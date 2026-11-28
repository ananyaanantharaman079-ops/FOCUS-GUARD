const PAGE_SOURCE = "focusguard-dashboard";
const EXTENSION_SOURCE = "focusguard-extension";

window.addEventListener("message", (event) => {
  if (
    event.source !== window
    || event.origin !== window.location.origin
    || event.data?.source !== PAGE_SOURCE
  ) {
    return;
  }

  const request = event.data;
  let message;
  if (request.type === "START_SESSION") {
    const profileId = Number(request.profileId);
    const sessionId = Number(request.sessionId);
    if (!Number.isInteger(profileId) || !Number.isInteger(sessionId)) {
      return;
    }

    message = {
      type: request.type,
      profileId,
      sessionId,
      goal: String(request.goal || ""),
    };
  } else if (request.type === "END_SESSION") {
    message = { type: request.type };
  } else {
    return;
  }

  chrome.runtime.sendMessage(message, (response) => {
    const runtimeError = chrome.runtime.lastError;
    window.postMessage(
      {
        source: EXTENSION_SOURCE,
        type: "SESSION_SYNC_RESULT",
        ok: Boolean(response?.ok),
        error: runtimeError?.message || response?.error || "",
      },
      event.origin,
    );
  });
});
