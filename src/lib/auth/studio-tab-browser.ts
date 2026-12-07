import { studioTabSessionKey, studioTabProofPattern } from "./studio-tab-session";

let initialized: Promise<boolean> | undefined;

export function initializeStudioTabTransport() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(false);
  if (initialized) return initialized;
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "rawabet:read-studio-tab-proof") {
      event.ports[0]?.postMessage(sessionStorage.getItem(studioTabSessionKey));
    }
  });
  initialized = (async () => {
    await navigator.serviceWorker.register("/rawabet-studio-session.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return true;
    return new Promise<boolean>((resolve) => {
      const finish = () => {
        clearTimeout(timeout);
        navigator.serviceWorker.removeEventListener("controllerchange", finish);
        resolve(Boolean(navigator.serviceWorker.controller));
      };
      const timeout = window.setTimeout(finish, 3000);
      navigator.serviceWorker.addEventListener("controllerchange", finish);
    });
  })().catch(() => false);
  return initialized;
}

export function storeStudioTabProof(proof: string) {
  if (!studioTabProofPattern.test(proof)) return false;
  try {
    sessionStorage.setItem(studioTabSessionKey, proof);
    return true;
  } catch {
    return false;
  }
}
