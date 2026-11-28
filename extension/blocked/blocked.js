const API_BASE = window.FOCUSGUARD_API_BASE;

async function initializeBlockedPage() {
  const state = await chrome.storage.local.get([
    "activeProfile",
    "activeSessionId",
    "focusGoal",
    "emergencyOverrides",
  ]);

  const profile = state.activeProfile;
  document.getElementById("profile-name").textContent =
    profile ? `Active profile: ${profile.name}` : "Active profile unavailable";
  document.getElementById("goal-name").textContent =
    state.focusGoal ? `Focus goal: ${state.focusGoal}` : "No focus goal set";

  const blockedUrl = new URL(window.location.href);
  let website = blockedUrl.searchParams.get("domain") || "";
  if (!website) {
    try {
      website = new URL(document.referrer).hostname;
    } catch (error) {
      website = "";
    }
  }
  website = website || "Unknown website";
  document.getElementById("blocked-domain").textContent = website;

  if (state.activeSessionId) {
    fetch(`${API_BASE}/api/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: state.activeSessionId,
        profile_id: state.activeProfile?.id,
        event_type: "blocked_attempt",
        website_domain: website === "Unknown website" ? "" : website,
      }),
    }).catch(() => {});
  }

  const remainingOverrides = Math.max(
    0,
    (state.activeProfile?.emergency_override_limit ?? 2)
      - (state.emergencyOverrides?.count ?? 0),
  );
  const overrideStatus = document.getElementById("override-status");
  overrideStatus.textContent = `${remainingOverrides} emergency override${remainingOverrides === 1 ? "" : "s"} remaining`;

  if (remainingOverrides === 0) {
    document.querySelectorAll("[data-minutes]").forEach((button) => {
      button.disabled = true;
    });
  }

  document.querySelectorAll("[data-minutes]").forEach((button) => {
    button.addEventListener("click", () => {
      chrome.runtime.sendMessage(
        {
          type: "EMERGENCY_ACCESS",
          domain: website,
          minutes: Number(button.dataset.minutes),
        },
        (response) => {
          const status = document.getElementById("override-status");
          if (chrome.runtime.lastError || !response?.ok) {
            status.textContent = response?.reason || "Emergency access unavailable";
            return;
          }
          status.textContent =
            `Emergency access active for ${button.dataset.minutes} minutes.`;
          if (state.activeSessionId) {
            fetch(`${API_BASE}/api/events`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                session_id: state.activeSessionId,
                profile_id: state.activeProfile?.id,
                event_type: "emergency_override",
                website_domain: website === "Unknown website" ? "" : website,
              }),
            }).catch(() => {});
          }
          window.setTimeout(() => {
            if (website && website !== "Unknown website") {
              window.location.assign(`https://${website}`);
            }
          }, 300);
        },
      );
    });
  });
}

document.getElementById("return-focus").addEventListener("click", () => {
  window.close();
  if (window.history.length > 1) {
    window.history.back();
  }
});

initializeBlockedPage();
