export function createHostBridge(handlers = {}) {
  const isEmbedded = window.parent && window.parent !== window;
  const targetOrigin = window.location.origin;

  function postToHost(type, payload = {}) {
    if (!isEmbedded) return;
    try {
      window.parent.postMessage({ type, payload }, targetOrigin);
    } catch (_) {}
  }

  function onMessage(event) {
    if (event.origin !== targetOrigin) return;
    if (isEmbedded && event.source !== window.parent) return;
    const data = event.data;
    if (!data || typeof data.type !== "string" || !data.type.startsWith("nkpdf:v1:")) return;

    switch (data.type) {
      case "nkpdf:v1:activate":
        handlers.onActivate?.(data.payload || {});
        break;
      case "nkpdf:v1:suspend":
        handlers.onSuspend?.(data.payload || {});
        break;
      case "nkpdf:v1:theme":
        handlers.onTheme?.(data.payload || {});
        break;
      default:
        break;
    }
  }

  window.addEventListener("message", onMessage);

  return {
    isEmbedded,
    sendReady: (meta = {}) => postToHost("rubik:v1:ready", meta),
    requestClose: () => postToHost("rubik:v1:request-close", {}),
    sendCheckpoint: (cp) => postToHost("rubik:v1:checkpoint", cp),
    sendError: (err) => postToHost("rubik:v1:error", { message: String(err?.message || err) }),
    destroy: () => window.removeEventListener("message", onMessage),
  };
}
