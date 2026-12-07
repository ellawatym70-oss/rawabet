import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { MessageChannel } from "node:worker_threads";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

test("Studio session proof stays with the requesting tab and Studio's same-origin requests", async () => {
  const source = await readFile(new URL("../../public/rawabet-studio-session.js", import.meta.url), "utf8");
  const origin = "https://studio.example.test";
  const listeners = new Map();
  const proof = "A".repeat(43);
  const tabStorage = new Map([["original-tab", proof]]);
  const self = {
    location: { origin },
    addEventListener(name, handler) { listeners.set(name, handler); },
    clients: {
      async get(id) {
        return {
          postMessage(message, ports) {
            assert.equal(message.type, "rawabet:read-studio-tab-proof");
            ports[0].postMessage(tabStorage.get(id) ?? null);
            ports[0].close();
          },
        };
      },
    },
  };
  runInNewContext(source, {
    self, URL, MessageChannel, Request, Headers, setTimeout, clearTimeout,
    fetch: async (request) => ({ url: request.url, header: request.headers.get("x-rawabet-studio-session") }),
  });

  function request(url, clientId, mode = "cors") {
    let response;
    const input = new Request(url);
    listeners.get("fetch")({
      request: mode === "navigate" ? { url, mode } : input,
      clientId,
      respondWith(promise) { response = promise; },
    });
    return response;
  }

  assert.equal((await request(origin + "/api/studio/session", "original-tab")).header, proof);
  assert.equal((await request(origin + "/studio/articles", "original-tab")).header, proof);
  assert.equal(request(origin + "/studio", "original-tab", "navigate"), undefined);
  assert.equal((await request(origin + "/api/studio/session", "new-tab")).header, null);
  tabStorage.set("reloaded-tab", tabStorage.get("original-tab"));
  assert.equal((await request(origin + "/api/studio/session", "reloaded-tab")).header, proof);
  tabStorage.delete("original-tab");
  assert.equal((await request(origin + "/api/studio/session", "original-tab")).header, null);
  assert.equal(request("https://external.example.test/studio", "original-tab"), undefined);
  assert.equal(request(origin + "/api/public/views/frontpage", "original-tab"), undefined);
});
