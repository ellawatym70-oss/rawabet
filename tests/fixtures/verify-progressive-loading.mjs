import assert from "node:assert/strict";

export async function verifyProgressiveLoading(tab, origin, waitFor) {
  assert.equal(new URL(origin).hostname, "127.0.0.1");
  await tab.command("Network.enable");
  await tab.command("Network.setCacheDisabled", { cacheDisabled: true });
  await tab.command("Network.emulateNetworkConditions", {
    offline: false, latency: 300, downloadThroughput: 93750, uploadThroughput: 31250, connectionType: "cellular3g",
  });
  await tab.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const paused = new Map();
  tab.events.addEventListener("Fetch.requestPaused", ({ detail }) => paused.set(detail.requestId, detail.request.url));
  const hold = (...patterns) => tab.command("Fetch.enable", { patterns: patterns.map(urlPattern => ({ urlPattern })) });
  async function resumeAll() {
    await tab.command("Fetch.disable");
    paused.clear();
  }
  const waiting = fragment => [...paused.values()].some(url => url.includes(fragment));
  const shown = expression => tab.evaluate(expression);

  await hold("*/api/public/views/feed", "*/api/public/views/chrome");
  await tab.command("Page.navigate", { url: origin + "/" });
  await waitFor(() => shown("document.querySelector('header button[aria-label]') && !!document.querySelector('main [data-loading-layout]')"), "Page shell visible before frontpage response");
  assert.ok(waiting("/feed"));
  await resumeAll();
  await waitFor(() => shown("!!document.querySelector('main a[href^=\"/articles/fixture-\"]')"), "Article headlines visible");

  await hold("*part=footer", "*cover-data*", "*/_next/image*");
  await tab.command("Page.navigate", { url: origin + "/articles/fixture-data_report" });
  await waitFor(() => shown("!!document.querySelector('article h1') && !!document.querySelector('#rawabet-article-prose')?.innerText.trim()"), "Headline and body readable on 3G");
  await waitFor(() => waiting("part=footer") && (waiting("cover-data") || waiting("/_next/image")), "Cover and related content are still pending");
  assert.equal(await shown("document.querySelector('article figure img')?.naturalWidth"), 0);
  await resumeAll();
  await waitFor(() => shown("document.querySelector('article figure img')?.naturalWidth > 0 && !document.querySelector('article [data-loading-layout]')"), "Cover and footer finish independently");

  await hold("*/api/studio/session");
  await tab.command("Page.navigate", { url: origin + "/studio" });
  await waitFor(() => waiting("/api/studio/session"), "Session held");
  assert.ok(await shown("document.querySelector('header')?.innerText.includes('غرفة التحرير') && !!document.querySelector('main [data-loading-layout]')"));
  assert.equal(await shown("!!document.querySelector('main h1, #attention-heading')"), false);

  // Reconfigure interception before resuming the session so the secondary panel is held.
  const sessionRequests = [...paused.keys()];
  await hold("*/api/studio/views/overview-activity*");
  for (const requestId of sessionRequests) await tab.command("Fetch.continueRequest", { requestId });
  await waitFor(() => shown("!!document.querySelector('main h1') && !!document.querySelector('[aria-label=\"ملخص حالة المواد\"]') && !!document.querySelector('[role=tablist]')"), "Desk title, counters and queues are usable");
  assert.ok(waiting("overview-activity"));
  assert.ok(await shown("!!document.querySelector('[aria-labelledby=activity-heading] [data-loading-layout]')"));
  await resumeAll();
  await waitFor(() => shown("!document.querySelector('[aria-labelledby=activity-heading] [data-loading-layout]')"), "Activity appears after it arrives");
  console.log("Verified progressive rendering on cold mobile 3G: public navigation before data, article text before cover/footer, private desk sections before activity.");
}
