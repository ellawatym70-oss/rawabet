import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

const mobileMenu = "button[aria-label='فتح قائمة الأقسام']";
const screenshots = new URL("../../.next/verification-browser-matrix/", import.meta.url);

function visible(selector) {
  return `[...document.querySelectorAll(${JSON.stringify(selector)})].some((node) => node.getClientRects().length > 0)`;
}

export async function verifyBrowserLayout({ tab, waitFor, origin, editorPath, publicSamples }) {
  await mkdir(screenshots, { recursive: true });
  const cases = [
    { name: "home", path: "/", ready: visible("main a[href^='/articles/fixture-']") },
    { name: "news-section", path: "/sections/news", ready: visible("main a[href='/articles/fixture-news']") },
    ...publicSamples.map(({ type, slug, title }) => ({
      name: type, path: `/articles/${slug}`,
      ready: `document.querySelector('article h1')?.textContent.trim() === ${JSON.stringify(title)}`,
    })),
    { name: "studio", path: editorPath, ready: visible("#article-title-input") },
  ];

  for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
    await tab.command("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    for (const theme of ["light", "dark"]) {
      await tab.command("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
      for (const { name, path, ready } of cases) {
        const label = `${name}-${width}-${theme}`;
        await tab.command("Page.navigate", { url: origin + path });
        try {
          await waitFor(() => tab.evaluate(
            `location.pathname === ${JSON.stringify(path)} && (${ready})`,
          ), `${label} loaded its expected content`);
        } catch (error) {
          const page = await tab.evaluate("({ path: location.pathname, state: document.readyState, text: document.body?.innerText.slice(0, 450) })");
          throw new Error(`${error.message}: ${JSON.stringify(page)}`, { cause: error });
        }
        await waitFor(() => tab.evaluate("document.fonts.status === 'loaded'"), `${label} fonts finished loading`);
        if (name === "data_report") {
          const cover = "article img[alt]:not([alt=''])";
          await waitFor(() => tab.evaluate(`((image) => image?.complete && image.naturalWidth > 0)(document.querySelector(${JSON.stringify(cover)}))`), `${label} cover loaded`);
        }
        const geometry = await tab.evaluate(`(() => {
          const root = document.documentElement;
          const content = document.querySelector('#article-title-input, main article h1, main h1')?.getBoundingClientRect();
          return { lang: root.lang, dir: root.dir, theme: root.dataset.theme, width: root.clientWidth,
            contentWidth: root.scrollWidth, contentBounds: content ? [content.left, content.right] : null };
        })()`);
        assert.equal(geometry.lang, "ar", label);
        assert.equal(geometry.dir, "rtl", label);
        assert.equal(geometry.theme, theme, label);
        assert.ok(geometry.contentWidth <= geometry.width + 1, `${label} overflows: ${JSON.stringify(geometry)}`);
        if (name !== "home" && geometry.contentBounds) {
          assert.ok(geometry.contentBounds[0] >= -1 && geometry.contentBounds[1] <= width + 1,
            `${label} clips the content heading: ${geometry.contentBounds}`);
        }
        const { data } = await tab.command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        await writeFile(new URL(`${label}.png`, screenshots), Buffer.from(data, "base64"));
      }
    }
  }
  console.log(`Verified ${cases.length * 6} Arabic RTL layout captures across three widths and both themes.`);

  await tab.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await tab.command("Page.navigate", { url: origin + cases[2].path });
  await waitFor(() => tab.evaluate(`(${cases[2].ready}) && ${visible(mobileMenu)}`), "Mobile article and menu are visible");
  await tab.evaluate(`document.querySelector(${JSON.stringify(mobileMenu)}).focus(); document.activeElement.click();`);
  const toggle = "[role='dialog'] button[aria-label='التبديل إلى الوضع الفاتح']";
  await waitFor(() => tab.evaluate(visible(toggle)), "Mobile theme control is visible in the drawer");
  await tab.evaluate(`document.querySelector(${JSON.stringify(toggle)}).click();`);
  assert.equal(await tab.evaluate("document.documentElement.dataset.theme"), "light");
  await tab.command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await tab.command("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await waitFor(() => tab.evaluate(`document.activeElement?.matches(${JSON.stringify(mobileMenu)})`), "Closing the drawer returned keyboard focus");
  await tab.command("Page.reload");
  await waitFor(() => tab.evaluate(`(${cases[2].ready}) && document.documentElement.dataset.theme === 'light'`), "Theme persisted after reload");
  console.log("Verified the mobile theme control, Escape dismissal, and keyboard focus restoration.");
}
