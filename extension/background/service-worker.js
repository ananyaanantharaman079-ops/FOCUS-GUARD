importScripts("../config.js");

const API_BASE = self.FOCUSGUARD_API_BASE;
const RULE_ID_START = 10000;
const RULE_ID_END = 10999;
const emergencyRuleIds = new Set();

async function fetchProfile(profileId) {
  try {
    const response = await fetch(`${API_BASE}/api/profiles/${profileId}`);
    if (!response.ok) {
      return null;
    }
    return await response.json();
  } catch (error) {
    return null;
  }
}

function normalizedDomain(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^\/+|\/+$/g, "")
    .split("/")[0]
    .replace(/^\*?\./, "")
    .split(":")[0];
}

async function clearManagedRules() {
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const managedIds = existing
    .filter((rule) => rule.id >= RULE_ID_START && rule.id <= RULE_ID_END)
    .map((rule) => rule.id);
  if (managedIds.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: managedIds,
    });
  }
}

function redirectAction(domain = "") {
  const query = domain ? `?domain=${encodeURIComponent(domain)}` : "";
  return {
    type: "redirect",
    redirect: {
      url: `${chrome.runtime.getURL("blocked/blocked.html")}${query}`,
    },
  };
}

function domainRule(id, domain, priority, action = "block") {
  return {
    id,
    priority,
    action: action === "allow"
      ? { type: "allow" }
      : redirectAction(domain),
    condition: {
      urlFilter: `||${domain}^`,
      resourceTypes: [
        "main_frame",
        "sub_frame",
        "xmlhttprequest",
        "script",
        "image",
        "stylesheet",
      ],
      excludedInitiatorDomains: ["chrome-extension"],
    },
  };
}

async function applyProfileRestrictions(profile) {
  await clearManagedRules();
  if (!profile) {
    return;
  }

  const rules = [];
  let nextId = RULE_ID_START;
  const blocked = [...new Set(profile.blocked_websites || [])]
    .map(normalizedDomain)
    .filter(Boolean);
  const allowed = [...new Set(profile.allowed_websites || [])]
    .map(normalizedDomain)
    .filter(Boolean);

  if (profile.strict_mode) {
    rules.push({
      id: nextId++,
      priority: 2,
      action: redirectAction(),
      condition: {
        regexFilter: "^https?://",
        resourceTypes: ["main_frame"],
      },
    });

    allowed.forEach((domain) => {
      rules.push(domainRule(nextId++, domain, 3, "allow"));
    });
  }

  blocked.forEach((domain) => {
    rules.push(domainRule(nextId++, domain, 4, "block"));
  });

  if (nextId > RULE_ID_END) {
    throw new Error("Too many restriction rules for the extension limit");
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: rules,
  });
  await chrome.storage.local.set({
    activeProfile: profile,
    restrictionsApplied: true,
  });
}

async function addEmergencyRule(domain, durationMinutes) {
  const state = await chrome.storage.local.get([
    "emergencyOverrides",
    "activeProfile",
  ]);
  const overrides = state.emergencyOverrides || {
    count: 0,
    sessionId: null,
  };
  const limit = state.activeProfile?.emergency_override_limit ?? 2;
  if (overrides.count >= limit) {
    return { ok: false, reason: "Emergency limit reached" };
  }

  const duration = Number(durationMinutes);
  const allowedDuration = duration === 2
    ? state.activeProfile?.emergency_override_minutes === 2
      ? 2
      : duration
    : duration === 5
      ? 5
      : 0;
  if (!allowedDuration) {
    return { ok: false, reason: "Invalid emergency duration" };
  }

  const id = RULE_ID_END - emergencyRuleIds.size;
  emergencyRuleIds.add(id);
  await chrome.declarativeNetRequest.updateDynamicRules({
    addRules: [{
      id,
      priority: 5,
      action: { type: "allow" },
      condition: {
        urlFilter: `||${normalizedDomain(domain)}^`,
        resourceTypes: ["main_frame", "sub_frame", "xmlhttprequest"],
      },
    }],
  });

  overrides.count += 1;
  await chrome.storage.local.set({ emergencyOverrides: overrides });
  chrome.alarms.create(`emergency-${id}`, { delayInMinutes: allowedDuration });
  return { ok: true };
}

async function getActiveProfileId() {
  const state = await chrome.storage.local.get(["activeProfileId"]);
  return state.activeProfileId || null;
}

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.local.set({
    focusGuardInitialized: true,
    activeProfileId: null,
    emergencyOverrides: { count: 0, sessionId: null },
  });
  await clearManagedRules();
});

chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName !== "local" || !changes.activeProfileId) {
    return;
  }
  const profileId = changes.activeProfileId.newValue;
  if (!profileId) {
    await clearManagedRules();
    await chrome.storage.local.remove(["activeProfile"]);
    return;
  }

  const profile = await fetchProfile(profileId);
  if (profile) {
    await applyProfileRestrictions(profile);
  } else {
    const cached = await chrome.storage.local.get(["activeProfile"]);
    if (cached.activeProfile) {
      await applyProfileRestrictions(cached.activeProfile);
    }
  }
});

chrome.runtime.onStartup.addListener(async () => {
  const profileId = await getActiveProfileId();
  if (profileId) {
    const profile = await fetchProfile(profileId);
    if (profile) {
      await applyProfileRestrictions(profile);
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "APPLY_PROFILE") {
    fetchProfile(message.profileId).then(async (profile) => {
      if (!profile) {
        sendResponse({ ok: false, error: "Profile unavailable" });
        return;
      }
      await applyProfileRestrictions(profile);
      await chrome.storage.local.set({ activeProfileId: profile.id });
      sendResponse({ ok: true, profile });
    });
    return true;
  }

  if (message.type === "START_SESSION") {
    fetchProfile(message.profileId).then(async (profile) => {
      if (!profile) {
        sendResponse({ ok: false, error: "Profile unavailable" });
        return;
      }
      await chrome.storage.local.set({
        activeProfileId: profile.id,
        activeProfile: profile,
        activeSessionId: message.sessionId,
        emergencyOverrides: {
          count: 0,
          sessionId: message.sessionId,
        },
        focusGoal: message.goal || "",
      });
      await applyProfileRestrictions(profile);
      sendResponse({ ok: true, profile });
    });
    return true;
  }

  if (message.type === "END_SESSION") {
    clearManagedRules().then(async () => {
      await chrome.storage.local.remove([
        "activeProfile",
        "activeSessionId",
        "focusGoal",
      ]);
      await chrome.storage.local.set({ activeProfileId: null });
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message.type === "EMERGENCY_ACCESS") {
    addEmergencyRule(message.domain, message.minutes).then(sendResponse);
    return true;
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith("emergency-")) {
    return;
  }
  const id = Number(alarm.name.replace("emergency-", ""));
  emergencyRuleIds.delete(id);
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [id],
  });
});
