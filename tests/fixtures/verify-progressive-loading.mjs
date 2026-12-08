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

  await shown(`[...document.querySelectorAll('main a[href^="/articles/fixture-"]')]
    .find(link => link.getClientRects().length).click()`);
  await waitFor(() => shown("location.pathname.startsWith('/articles/') && !!document.querySelector('#rawabet-article-prose')?.innerText.trim()"), "Homepage article opens in full");

  await tab.command("Page.navigate", { url: origin + "/sections/data-reports" });
  const reportLink = 'main a[href="/articles/fixture-data_report"]';
  await waitFor(() => shown(`!!document.querySelector(${JSON.stringify(reportLink)})`), "Reports section includes a link to the report");
  assert.equal(await shown("document.querySelector('main h1')?.textContent.trim()"), "التقارير");
  await hold("*part=footer", "*cover-data*", "*/_next/image*");
  await tab.evaluate(`window.rawabetNavigationCheck = true;
    document.querySelector(${JSON.stringify(reportLink)}).click()`);
  await waitFor(() => shown("!!document.querySelector('article h1') && !!document.querySelector('#rawabet-article-prose')?.innerText.trim()"), "Headline and body readable on 3G");
  assert.ok(await shown("document.querySelector('[data-article-template=data_report]')?.innerText.includes('تقرير')"));
  assert.equal(await shown("Boolean(window.rawabetNavigationCheck)"), false, "The article opens directly from the browser link");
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
  await tab.command("Page.navigate", { url: origin + "/studio/articles/new" });
  const reportOption = 'main a[href="/studio/articles/new?type=data_report"]';
  await waitFor(() => shown(`document.querySelector(${JSON.stringify(reportOption)})?.textContent.includes("تقارير")`), "Studio offers reports");
  await shown(`document.querySelector(${JSON.stringify(reportOption)}).click()`);
  await waitFor(() => shown("document.querySelector('#td-collected-at')?.type === 'text'"), "Report accepts a date range");
  for (const id of ["td-data-source", "td-sample-size", "td-dataset-url", "td-data-method"]) {
    assert.ok(await shown(`!!document.getElementById(${JSON.stringify(id)})`), id);
  }
  console.log("Verified report labels and reporting fields in the browser.");
  console.log("Verified progressive rendering on cold mobile 3G: public navigation before data, article text before cover/footer, private desk sections before activity.");
}
