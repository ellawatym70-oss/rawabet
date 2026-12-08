import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fixtureReviewPin, fixtureStudioActors, getFixtureEditorSession } from "./verify-publication-lifecycle.mjs";
import { verifyProgressiveLoading } from "./verify-progressive-loading.mjs";
import { verifyBrowserLayout } from "./verify-browser-layout.mjs";

async function waitFor(condition, description) {
  const deadline = Date.now() + 15_000;
  do {
    const result = await condition();
    if (result) return result;
    await delay(100);
  } while (Date.now() < deadline);
  assert.fail(description);
}

async function openTab(debugOrigin) {
  const response = await fetch(debugOrigin + "/json/new?about:blank", { method: "PUT" });
  assert.ok(response.ok, "Browser opened a tab");
  const { webSocketDebuggerUrl } = await response.json();
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  const pending = new Map();
  const errors = [];
  const events = new EventTarget();
  let sequence = 0;
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown") {
      const { exceptionDetails } = message.params;
      errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    if (message.method) events.dispatchEvent(new CustomEvent(message.method, { detail: message.params }));
    pending.get(message.id)?.(message);
  });
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Browser did not answer ${method}`));
      }, 8000);
      pending.set(id, ({ result, error }) => {
        clearTimeout(timeout);
        pending.delete(id);
        if (error) reject(new Error(`${method}: ${error.message}`));
        else resolve(result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }
  return {
    command,
    events,
    errors,
    close: () => socket.close(),
    async evaluate(expression) {
      const { result, exceptionDetails } = await command("Runtime.evaluate", {
        expression,
        returnByValue: true,
      });
      assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
      return result.value;
    },
  };
}

const titleSelector = "document.querySelector('#article-title-input')";
const saveButton = `[...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'حفظ المسودة')`;
const pageHas = (text) => `document.body?.innerText.includes(${JSON.stringify(text)})`;
const titleValue = (tab) => tab.evaluate(`${titleSelector}?.value`);

async function editTitle(tab, title) {
  await tab.command("Page.bringToFront");
  await tab.evaluate(`${titleSelector}.focus(); ${titleSelector}.select();`);
  await tab.command("Input.insertText", { text: title });
  assert.equal(await titleValue(tab), title, JSON.stringify({
    page: await tab.evaluate("document.body?.innerText.slice(0, 450)"),
    errors: tab.errors,
  }));
}

async function setOffline(tab, offline) {
  await tab.command("Network.emulateNetworkConditions", {
    offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
  });
  await waitFor(() => tab.evaluate(`navigator.onLine === ${!offline}`), "Browser switched network state");
}

async function verifyTeamRemovalDialog(tab, origin) {
  const { cookieName, cookieValue } = getFixtureEditorSession(fixtureStudioActors.admin);
  await tab.command("Network.enable");
  await tab.command("Network.setCookie", { name: cookieName, value: cookieValue, url: origin, httpOnly: true });
  const removeButton = `Array.from(document.querySelectorAll('tr button')).find(button => button.textContent.trim() === 'إزالة')`;

  const screenshots = new URL("../../.next/verification-browser-matrix/", import.meta.url);
  await mkdir(screenshots, { recursive: true });
  for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
    await tab.command("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    for (const theme of ["light", "dark"]) {
      await tab.command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
      await tab.command("Page.navigate", { url: origin + "/studio/team" });
      await waitFor(() => tab.evaluate(`Boolean(${removeButton})`), "Administrator can open the removal dialog");
      assert.equal(await tab.evaluate(`Array.from(document.querySelectorAll('tr')).some(row =>
        row.textContent.includes('حسابك') && Array.from(row.querySelectorAll('button')).some(button => button.textContent.trim() === 'إزالة'))`), false);
      await tab.evaluate(`${removeButton}.click()`);
      await waitFor(() => tab.evaluate(`document.querySelector('[role="dialog"] input[type="password"]')?.required`), "Removal requires the current administrator password");
      await waitFor(() => tab.evaluate(`document.documentElement.dataset.theme === '${theme}'`), `Removal dialog uses ${theme} theme`);
      assert.ok(await tab.evaluate(`(() => {
        const dialog = document.querySelector('[role="dialog"]');
        const bounds = dialog.getBoundingClientRect();
        return dialog.dir === 'rtl' && bounds.left >= 0 && bounds.right <= innerWidth && dialog.scrollWidth <= dialog.clientWidth + 1;
      })()`), `Removal dialog fits the ${width}px viewport in ${theme} mode`);
      const { data } = await tab.command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      await writeFile(new URL(`remove-team-member-${width}-${theme}.png`, screenshots), Buffer.from(data, "base64"));
    }
  }
  await tab.command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await tab.command("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await waitFor(() => tab.evaluate(`!document.querySelector('[role="dialog"]')`), "Escape cancels the removal");
  console.log("Verified team removal password dialog in three viewport widths and both themes, including cancellation and self-removal safeguards.");
}

export async function verifyEditorContinuity(origin, fixture, browserPath, publicSamples) {
  assert.equal(new URL(origin).hostname, "127.0.0.1", "Only run against the local fixture");
  const temporaryRoot = resolve(tmpdir());
  const userData = resolve(await mkdtemp(join(temporaryRoot, "rawabet-browser-")));
  assert.equal(dirname(userData), temporaryRoot);
  const browser = spawn(browserPath, [
    "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--remote-debugging-port=0", `--user-data-dir=${userData}`, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  const exited = new Promise((resolve) => {
    browser.once("exit", resolve);
    browser.once("error", resolve);
  });
  const tabs = [];
  let browserSocket;
  try {
    const port = await waitFor(async () => {
      if (!browser.pid || browser.exitCode !== null) throw new Error("Could not launch the test browser");
      const contents = await readFile(join(userData, "DevToolsActivePort"), "utf8").catch(() => "");
      return Number(contents.split(/\r?\n/)[0]);
    }, "Browser debug port did not open");
    const debugOrigin = `http://127.0.0.1:${port}`;
    browserSocket = (await (await fetch(debugOrigin + "/json/version")).json()).webSocketDebuggerUrl;
    const { editorPath, cookieName, cookieValue, backupKey } = getFixtureEditorSession();
    const review = await openTab(debugOrigin);
    tabs.push(review);
    await review.command("Network.enable");
    await review.command("Network.setCookie", { name: cookieName, value: cookieValue, url: origin, httpOnly: true });
    await review.command("Page.navigate", { url: origin + "/studio/review" });
    await waitFor(() => review.evaluate(pageHas("فتح قسم المراجعة")), "Review room starts locked");
    await review.evaluate("document.querySelector('#review-queue-pin').focus()");
    await review.command("Input.insertText", { text: fixtureReviewPin });
    await review.evaluate("document.querySelector('#review-queue-pin').form.requestSubmit()");
    await waitFor(() => review.evaluate(pageHas("قفل قسم المراجعة")), "The chief opens the review room");
    await review.evaluate("document.querySelector('aside a[href=\"/studio/articles\"]').click()");
    await waitFor(() => review.evaluate("location.pathname === '/studio/articles'"), "The chief leaves the review room");
    await review.evaluate("history.back()");
    await waitFor(() => review.evaluate(pageHas("فتح قسم المراجعة")), "Returning to the review room requires the PIN again");
    console.log("Verified that returning to the review room in the browser requires the PIN again.");

    if (process.env.RAWABET_TEST_LAYOUT === "1") {
      const team = await openTab(debugOrigin);
      tabs.push(team);
      await verifyTeamRemovalDialog(team, origin);
    }

    const progressive = await openTab(debugOrigin);
    tabs.push(progressive);
    await verifyProgressiveLoading(progressive, origin, waitFor);

    const readBackup = (tab) => tab.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(backupKey)}))`);
    const initial = fixture.state();
    assert.equal(initial.status, "draft");

    async function openEditor(expectedTitle) {
      const tab = await openTab(debugOrigin);
      tabs.push(tab);
      await tab.command("Runtime.enable");
      await tab.command("Network.enable");
      const { success } = await tab.command("Network.setCookie", {
        name: cookieName, value: cookieValue, url: origin, httpOnly: true,
      });
      assert.ok(success, "Local fixture session cookie installed");
      await tab.command("Page.navigate", { url: origin + editorPath });
      await waitFor(async () => await titleValue(tab) === expectedTitle, "Studio editor loaded the expected draft");
      return tab;
    }

    const first = await openEditor(initial.title);
    const offlineTitle = "عنوان كُتب أثناء انقطاع الاتصال";
    await setOffline(first, true);
    await editTitle(first, offlineTitle);
    await waitFor(() => first.evaluate(pageHas("محفوظ محلياً")), "Editor acknowledged a failed offline save");
    assert.equal((await readBackup(first)).draft.title, offlineTitle);
    assert.equal((await readBackup(first)).baseVersion, initial.version);
    assert.equal(fixture.state().title, initial.title);
    assert.equal(fixture.state().version, initial.version);
    await setOffline(first, false);
    await waitFor(() => fixture.state().title === offlineTitle, "Online event retried the save automatically");
    await waitFor(async () => await readBackup(first) === null, "Successful save cleared the local backup");
    assert.equal(fixture.state().version, initial.version + 1);
    await first.command("Page.reload");
    await waitFor(async () => await titleValue(first) === offlineTitle, "Recovered title survived a reload");
    console.log("Verified Studio offline backup and automatic retry in a browser.");

    const second = await openEditor(offlineTitle);
    const firstTitle = "تعديل التبويب الأول المحفوظ";
    const secondTitle = "تعديل التبويب الثاني المتعارض";
    await editTitle(first, firstTitle);
    await first.evaluate(`${saveButton}.click()`);
    await waitFor(() => fixture.state().title === firstTitle, "First tab saved the current version");
    const firstVersion = fixture.state().version;
    assert.equal(firstVersion, initial.version + 2);
    await editTitle(second, secondTitle);
    await second.evaluate(`${saveButton}.click()`);
    await waitFor(() => second.evaluate(pageHas("تعارض في حفظ المسودة")), "Second tab displayed the conflict");
    assert.equal(fixture.state().title, firstTitle);
    assert.equal(fixture.state().version, firstVersion);
    assert.equal((await readBackup(second)).draft.title, secondTitle);
    assert.equal((await readBackup(second)).baseVersion, firstVersion - 1);
    await second.command("Page.reload");
    await waitFor(() => second.evaluate(pageHas("تنزيل النسخة المحلية")), "Reload made the conflicting backup available to download");
    assert.equal(await titleValue(second), firstTitle);
    console.log("Verified Studio two-tab conflict handling and local recovery in a browser.");

    await second.command("Network.deleteCookies", { name: cookieName, url: origin });
    await second.evaluate("window.dispatchEvent(new Event('focus'))");
    await waitFor(() => second.evaluate(pageHas("انتهت جلسة الدخول")), "Server rejection still closes the editor");
    assert.equal(await titleValue(second), undefined);
    console.log("Verified Studio still closes the editor after a session rejection.");

    if (process.env.RAWABET_TEST_LAYOUT === "1") {
      await first.evaluate(`localStorage.removeItem(${JSON.stringify(backupKey)})`);
      const layout = await openEditor(firstTitle);
      await verifyBrowserLayout({ tab: layout, waitFor, origin, editorPath, publicSamples });
    }
    const performanceMode = process.env.RAWABET_TEST_PERFORMANCE;
    if (performanceMode === "1" || performanceMode === "3g" || performanceMode === "both") {
      const { measurePublicPerformance } = await import("./measure-public-performance.mjs");
      const networks = performanceMode === "both" ? ["3g", "4g"] : [performanceMode === "3g" ? "3g" : "4g"];
      for (const network of networks) {
        const measurement = await openTab(debugOrigin);
        tabs.push(measurement);
        await measurePublicPerformance({ tab: measurement, waitFor, origin, network });
        measurement.close();
      }
    }
  } finally {
    if (browserSocket && browser.exitCode === null) {
      const connection = new WebSocket(browserSocket);
      await Promise.race([
        new Promise((resolve) => {
          connection.addEventListener("open", () => {
            connection.send(JSON.stringify({ id: 1, method: "Browser.close" }));
            resolve();
          }, { once: true });
          connection.addEventListener("error", resolve, { once: true });
        }),
        delay(2000),
      ]);
      await Promise.race([exited, delay(3000)]);
      connection.close();
    }
    for (const tab of tabs) tab.close();
    if (browser.exitCode === null) browser.kill();
    await exited;
    await rm(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch((error) => {
      if (!["EBUSY", "EPERM"].includes(error.code)) throw error;
      console.warn("Temporary Edge profile could not be removed:", error.code);
    });
  }
}
