const header = "x-rawabet-studio-session";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function readTabProof(clientId) {
  const client = clientId && await self.clients.get(clientId);
  if (!client) return null;
  const channel = new MessageChannel();
  return new Promise((resolve) => {
    const finish = (value) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), 750);
    channel.port1.onmessage = ({ data }) => {
      finish(typeof data === "string" && /^[A-Za-z0-9_-]{43}$/.test(data) ? data : null);
    };
    client.postMessage({ type: "rawabet:read-studio-tab-proof" }, [channel.port2]);
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.mode === "navigate" ||
    !/^\/(?:studio|api\/studio)(?:\/|$)/.test(url.pathname)) return;
  event.respondWith((async () => {
    const proof = await readTabProof(event.clientId);
    if (!proof) return fetch(request);
    const headers = new Headers(request.headers);
    headers.set(header, proof);
    return fetch(new Request(request, { headers, redirect: "manual" }));
  })());
});
