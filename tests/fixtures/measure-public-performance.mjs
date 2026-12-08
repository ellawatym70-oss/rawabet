import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(import.meta.url);
const cases = [
  { path: "/", ready: "[...document.querySelectorAll('main a[href^=\"/articles/fixture-\"]')].some((link) => link.getClientRects().length)" },
  { path: "/sections/news", ready: "Boolean(document.querySelector('main a[href=\"/articles/fixture-news\"]'))" },
  { path: "/articles/fixture-data_report", ready: "Boolean(document.querySelector('article h1')) && [...document.querySelectorAll('article img')].some((img) => img.complete && img.naturalWidth > 0)" },
];
const viewport = {
  width: 390, height: 844, deviceScaleFactor: 1, cpuRate: 4,
  browserCache: "disabled", repeats: 3, interaction: "open mobile navigation",
};
const networks = {
  "4g": { latencyMs: 70, downloadBytesPerSecond: 200_000, uploadBytesPerSecond: 93_750, connectionType: "cellular4g" },
  "3g": { latencyMs: 300, downloadBytesPerSecond: 93_750, uploadBytesPerSecond: 31_250, connectionType: "cellular3g" },
};

function summarize(entries, key) {
  const values = entries.map((entry) => entry[key]).filter(Number.isFinite).sort((a, b) => a - b);
  if (values.length === 0) return null;
  return { samples: values.length, min: values[0], median: values[Math.floor(values.length / 2)], max: values.at(-1) };
}

export async function measurePublicPerformance({ tab, waitFor, origin, network }) {
  const profile = { ...viewport, network, ...networks[network] };
  const webVitals = await readFile(require.resolve("next/dist/compiled/web-vitals/web-vitals.js"), "utf8");
  const installMetrics = `(() => {
    // Next's bundled CommonJS wrapper expects these Node bindings.
    const module = { exports: {} };
    const __dirname = "";
    ${webVitals}
    const metrics = Object.create(null);
    window.rawabetTestVitals = metrics;
    const longTasks = [];
    window.rawabetTestLongTasks = longTasks;
    new PerformanceObserver((list) => {
      longTasks.push(...list.getEntries().map(({ startTime, duration }) => ({ startTime, duration })));
    }).observe({ type: "longtask", buffered: true });
    for (const name of ["LCP", "CLS", "INP"]) {
      module.exports["on" + name](({ value, entries }) => {
        metrics[name] = value;
        if (name === "LCP") {
          const latest = entries.at(-1);
          const imageUrl = latest?.url ? new URL(latest.url, location.origin) : null;
          metrics.lcpElement = latest?.element?.tagName ?? null;
          metrics.lcpImagePath = imageUrl?.pathname ?? null;
        }
      }, { reportAllChanges: true, durationThreshold: 16 });
    }
  })();`;
  await tab.command("Page.enable");
  await tab.command("Page.addScriptToEvaluateOnNewDocument", { source: installMetrics });
  await tab.command("Network.enable");
  await tab.command("Network.setCacheDisabled", { cacheDisabled: true });
  await tab.command("Network.emulateNetworkConditions", {
    offline: false, latency: profile.latencyMs, downloadThroughput: profile.downloadBytesPerSecond,
    uploadThroughput: profile.uploadBytesPerSecond, connectionType: profile.connectionType,
  });
  await tab.command("Emulation.setCPUThrottlingRate", { rate: profile.cpuRate });
  await tab.command("Emulation.setDeviceMetricsOverride", {
    width: profile.width, height: profile.height, deviceScaleFactor: profile.deviceScaleFactor, mobile: true,
  });
  await tab.command("Page.bringToFront");

  const tested = [];
  for (const { path, ready } of cases) {
    const samples = [];
    for (let visit = 0; visit < profile.repeats; visit++) {
      await tab.command("Page.navigate", { url: "about:blank" });
      await waitFor(() => tab.evaluate("location.href === 'about:blank'"), "Previous measurement document closed");
      await tab.command("Page.navigate", { url: origin + path });
      await waitFor(() => tab.evaluate(`location.pathname === ${JSON.stringify(path)} && (${ready})`), `${path} loaded`);
      const contentReadyMs = await tab.evaluate("Math.round(performance.now())");
      if (!await tab.evaluate("Boolean(window.rawabetTestVitals)")) await tab.evaluate(installMetrics);
      try {
        await waitFor(() => tab.evaluate("Number.isFinite(window.rawabetTestVitals?.LCP)"), `${path} registered LCP`);
      } catch (error) {
        const state = await tab.evaluate(`({
          visibility: document.visibilityState, metrics: window.rawabetTestVitals,
          supported: PerformanceObserver.supportedEntryTypes, paint: performance.getEntriesByType("paint").map(({ name }) => name),
        })`);
        throw new Error(`${error.message}: ${JSON.stringify(state)}`, { cause: error });
      }
      await delay(1250);
      const { x, y } = await tab.evaluate(`(() => {
        const button = document.querySelector('button[aria-label="فتح قائمة الأقسام"]');
        const { left, top, width, height } = button.getBoundingClientRect();
        return { x: left + width / 2, y: top + height / 2 };
      })()`);
      const menuStart = performance.now();
      await tab.command("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, x, y });
      await tab.command("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, x, y });
      await waitFor(() => tab.evaluate("Boolean(document.querySelector('[role=dialog]'))"), "Measured mobile navigation opened");
      const menuOpenMs = Math.round(performance.now() - menuStart);
      await delay(1100);
      const sample = await tab.evaluate(`(() => {
        const { LCP, CLS, INP, lcpElement, lcpImagePath } = window.rawabetTestVitals;
        const resources = performance.getEntriesByType("resource").filter(({ name }) => new URL(name).origin === location.origin);
        const scripts = resources.filter(({ name }) => new URL(name).pathname.endsWith(".js"));
        const mainData = location.pathname === "/"
          ? "/api/public/views/feed"
          : location.pathname.startsWith("/articles/")
            ? "/api/public" + location.pathname
            : "/api/public/views/section";
        const cover = document.querySelector("article figure img")?.currentSrc;
        const dataRequests = resources.filter(({ name }) => new URL(name).pathname === mainData && new URL(name).searchParams.get("part") !== "footer");
        const coverRequests = cover ? resources.filter(({ name }) => name === cover) : [];
        const times = (entries, key) => entries.map((entry) => Math.round(entry[key]));
        const firstPaint = performance.getEntriesByName("first-contentful-paint")[0];
        const navigation = performance.getEntriesByType("navigation")[0];
        const scriptsBeforePaint = scripts.filter(({ responseEnd }) => responseEnd <= LCP);
        const longTasksBeforePaint = window.rawabetTestLongTasks.filter(({ startTime }) => startTime < LCP);
        return {
          lcpMs: Math.round(LCP), cls: CLS, inpMs: INP ?? null,
          lcpElement, lcpImagePath,
          firstContentfulPaintMs: firstPaint ? Math.round(firstPaint.startTime) : null,
          documentFirstByteMs: navigation ? Math.round(navigation.responseStart) : null,
          encodedJsBytes: scripts.reduce((sum, resource) => sum + resource.encodedBodySize, 0),
          scriptsBeforePaint: scriptsBeforePaint.map(({ name, encodedBodySize, responseEnd }) => ({
            file: new URL(name).pathname, bytes: encodedBodySize, endMs: Math.round(responseEnd),
          })),
          prePaintJsBytes: scriptsBeforePaint.reduce((sum, { encodedBodySize }) => sum + encodedBodySize, 0),
          prePaintLongTaskMs: Math.round(longTasksBeforePaint.reduce((sum, { startTime, duration }) =>
            sum + Math.min(duration, LCP - startTime), 0)),
          lastScriptEndMs: Math.round(Math.max(0, ...scripts.map(({ responseEnd }) => responseEnd))),
          resourceCount: resources.length,
          mainDataStartsMs: times(dataRequests, "startTime"),
          mainDataEndsMs: times(dataRequests, "responseEnd"),
          coverStartsMs: times(coverRequests, "startTime"),
          coverEndsMs: times(coverRequests, "responseEnd"),
          coverEncodedBytes: coverRequests.reduce((sum, resource) => sum + resource.encodedBodySize, 0),
        };
      })()`);
      assert.ok(sample.lcpMs > 0 && Number.isFinite(sample.cls) && sample.encodedJsBytes > 0, JSON.stringify(sample));
      if (!path.startsWith("/articles/")) assert.equal(sample.mainDataStartsMs.length, 1, "Listing data preload is reused");
      if (path.startsWith("/articles/")) assert.equal(sample.coverStartsMs.length, 1, "The cover is downloaded once");
      samples.push({ ...sample, contentReadyMs, menuOpenMs });
    }
    const summaryKeys = [
      "lcpMs", "cls", "inpMs", "encodedJsBytes", "resourceCount", "contentReadyMs",
      "firstContentfulPaintMs", "documentFirstByteMs", "lastScriptEndMs", "coverEncodedBytes",
      "prePaintJsBytes", "prePaintLongTaskMs", "menuOpenMs",
    ];
    const summary = Object.fromEntries(summaryKeys.map((key) => [key, summarize(samples, key)]));
    tested.push({ path, samples, summary });
    console.log(`Public performance ${path}: ${JSON.stringify(summary)}`);
  }
  await writeFile(
    new URL(`../../.next/verification-public-performance${network === "3g" ? "-3g" : ""}.json`, import.meta.url),
    JSON.stringify({ profile, tested }, null, 2) + "\n",
  );
  for (const { path, summary } of tested) {
    assert.ok(summary.cls.max < 0.1, `${path} exceeded the CLS launch target in a lab visit`);
  }
}
