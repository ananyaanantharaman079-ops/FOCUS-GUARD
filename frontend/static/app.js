const pageTitle = document.getElementById("page-title");
const backendStatus = document.getElementById("backend-status");
const navItems = document.querySelectorAll(".nav-item");
const pages = document.querySelectorAll(".page");

const pageNames = {
  dashboard: "Dashboard",
  profiles: "Focus Profiles",
  sessions: "Focus Session",
  blocking: "Website Blocking",
  youtube: "YouTube Educational Mode",
  analytics: "Analytics",
  settings: "Settings",
};

function showPage(pageName) {
  navItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.page === pageName);
  });

  pages.forEach((page) => {
    page.classList.toggle("active", page.id === `${pageName}-page`);
  });

  pageTitle.textContent = pageNames[pageName] || "Dashboard";
  history.replaceState(null, "", `/dashboard#${pageName}`);
}

navItems.forEach((item) => {
  item.addEventListener("click", () => showPage(item.dataset.page));
});

async function checkBackend() {
  try {
    const response = await fetch("/api/health");
    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const data = await response.json();
    backendStatus.textContent = `Backend online - ${data.version}`;
    backendStatus.className = "service-status online";
  } catch (error) {
    backendStatus.textContent = "Backend offline";
    backendStatus.className = "service-status offline";
  }
}

const initialPage = window.location.hash.slice(1);
showPage(pageNames[initialPage] ? initialPage : "dashboard");
checkBackend();

const profileForm = document.getElementById("profile-form");
const profileList = document.getElementById("profile-list");
const profileError = document.getElementById("profile-error");

function linesFromText(id) {
  return document
    .getElementById(id)
    .value.split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function resetProfileForm() {
  profileForm.reset();
  document.getElementById("profile-id").value = "";
  document.getElementById("profile-duration").value = "50";
  document.getElementById("profile-youtube-filter").checked = true;
  document.getElementById("profile-hide-shorts").checked = true;
  document.getElementById("profile-override-minutes").value = "5";
  document.getElementById("profile-override-limit").value = "2";
  profileForm.hidden = true;
  profileError.textContent = "";
}

function openProfileForm(profile = null) {
  profileForm.hidden = false;
  profileError.textContent = "";
  document.getElementById("profile-id").value = profile ? String(profile.id) : "";
  document.getElementById("profile-name").value = profile ? profile.name : "";
  document.getElementById("profile-blocked").value = profile ? profile.blocked_websites.join("\n") : "";
  document.getElementById("profile-allowed").value = profile ? profile.allowed_websites.join("\n") : "";
  document.getElementById("profile-youtube").value = profile ? profile.allowed_youtube_channels.join("\n") : "";
  document.getElementById("profile-duration").value = profile ? String(profile.timer_duration) : "50";
  document.getElementById("profile-strict").checked = profile ? profile.strict_mode : false;
  document.getElementById("profile-youtube-filter").checked = profile ? profile.youtube_filter_enabled : true;
  document.getElementById("profile-hide-shorts").checked = profile ? profile.hide_shorts : true;
  document.getElementById("profile-override-minutes").value = profile ? String(profile.emergency_override_minutes) : "5";
  document.getElementById("profile-override-limit").value = profile ? String(profile.emergency_override_limit) : "2";
  document.getElementById("profile-name").focus();
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = String(value);
  return element.innerHTML;
}

async function loadProfiles() {
  try {
    const response = await fetch("/api/profiles");
    if (!response.ok) {
      throw new Error("Could not load profiles");
    }
    const profiles = await response.json();
    if (profiles.length === 0) {
      profileList.textContent = "No focus profiles found.";
      return;
    }

    profileList.innerHTML = profiles.map((profile) => `
      <article class="managed-profile" data-profile-id="${profile.id}">
        <div>
          <h3>${escapeHtml(profile.name)}</h3>
          <p>${profile.strict_mode ? "Strict mode" : "Standard mode"}</p>
        </div>
        <div>
          <p>Blocked</p>
          <strong>${profile.blocked_websites.length}</strong>
        </div>
        <div>
          <p>Timer</p>
          <strong>${profile.timer_duration}m</strong>
        </div>
        <div class="profile-actions">
          <button class="small-button" type="button" data-action="activate">Use</button>
          <button class="small-button" type="button" data-action="edit">Edit</button>
          <button class="small-button" type="button" data-action="duplicate">Duplicate</button>
          <button class="danger-button" type="button" data-action="delete">Delete</button>
        </div>
      </article>
    `).join("");
  } catch (error) {
    profileError.textContent = error.message;
  }
}

document.getElementById("new-profile").addEventListener("click", () => openProfileForm());
document.getElementById("cancel-profile").addEventListener("click", resetProfileForm);

profileForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const profileId = document.getElementById("profile-id").value;
  const payload = {
    name: document.getElementById("profile-name").value.trim(),
    blocked_websites: linesFromText("profile-blocked"),
    allowed_websites: linesFromText("profile-allowed"),
    allowed_youtube_channels: linesFromText("profile-youtube"),
    timer_duration: Number(document.getElementById("profile-duration").value),
    strict_mode: document.getElementById("profile-strict").checked,
    youtube_filter_enabled: document.getElementById("profile-youtube-filter").checked,
    hide_shorts: document.getElementById("profile-hide-shorts").checked,
    emergency_override_minutes: Number(document.getElementById("profile-override-minutes").value),
    emergency_override_limit: Number(document.getElementById("profile-override-limit").value),
  };

  try {
    const response = await fetch(profileId ? `/api/profiles/${profileId}` : "/api/profiles", {
      method: profileId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.detail || "Could not save profile");
    }
    resetProfileForm();
    await loadProfiles();
  } catch (error) {
    profileError.textContent = error.message;
  }
});

profileList.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }

  const card = button.closest("[data-profile-id]");
  const profileId = card.dataset.profileId;
  const action = button.dataset.action;

  try {
    if (action === "activate") {
      localStorage.setItem("focusguard.activeProfileId", profileId);
      if (typeof chrome !== "undefined" && chrome.storage) {
        await chrome.storage.local.set({ activeProfileId: Number(profileId) });
      }
      profileError.textContent = "Profile selected.";
      return;
    }

    if (action === "delete") {
      if (!window.confirm("Delete this focus profile?")) {
        return;
      }
      const response = await fetch(`/api/profiles/${profileId}`, { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Could not delete profile");
      }
      await loadProfiles();
      return;
    }

    const response = await fetch(`/api/profiles/${profileId}`);
    if (!response.ok) {
      throw new Error("Could not load profile");
    }
    const profile = await response.json();

    if (action === "edit") {
      openProfileForm(profile);
    } else if (action === "duplicate") {
      openProfileForm({
        ...profile,
        id: null,
        name: `${profile.name} Copy`,
      });
    }
  } catch (error) {
    profileError.textContent = error.message;
  }
});

loadProfiles();

const blockingProfileSelect = document.getElementById("blocking-profile");
const blockingStatus = document.getElementById("blocking-status");
let blockingProfiles = [];

function textLines(id) {
  return document
    .getElementById(id)
    .value.split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean);
}

async function loadBlockingProfiles() {
  try {
    const response = await fetch("/api/profiles");
    if (!response.ok) {
      throw new Error("Could not load profiles");
    }
    blockingProfiles = await response.json();
    blockingProfileSelect.innerHTML = blockingProfiles
      .map((profile) => `<option value="${profile.id}">${escapeHtml(profile.name)}</option>`)
      .join("");
    if (blockingProfiles.length > 0) {
      loadBlockingFields(blockingProfiles[0]);
    }
  } catch (error) {
    blockingStatus.textContent = error.message;
  }
}

function loadBlockingFields(profile) {
  document.getElementById("blocking-blocked").value =
    profile.blocked_websites.join("\n");
  document.getElementById("blocking-allowed").value =
    profile.allowed_websites.join("\n");
  blockingStatus.textContent = "";
}

blockingProfileSelect.addEventListener("change", () => {
  const profile = blockingProfiles.find(
    (item) => String(item.id) === blockingProfileSelect.value,
  );
  if (profile) {
    loadBlockingFields(profile);
  }
});

document.getElementById("save-blocking").addEventListener("click", async () => {
  const profile = blockingProfiles.find(
    (item) => String(item.id) === blockingProfileSelect.value,
  );
  if (!profile) {
    blockingStatus.textContent = "Select a profile first.";
    return;
  }

  const payload = {
    ...profile,
    blocked_websites: textLines("blocking-blocked"),
    allowed_websites: textLines("blocking-allowed"),
  };
  delete payload.id;
  delete payload.created_at;
  delete payload.updated_at;

  try {
    const response = await fetch(`/api/profiles/${profile.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.detail || "Could not save restrictions");
    }
    blockingStatus.textContent = "Restrictions saved.";
    blockingStatus.style.color = "#62dda9";
    await loadBlockingProfiles();
  } catch (error) {
    blockingStatus.textContent = error.message;
    blockingStatus.style.color = "#ff9b9b";
  }
});

loadBlockingProfiles();

const sessionProfileSelect = document.getElementById("session-profile");
const sessionDurationInput = document.getElementById("session-duration");
const sessionGoalInput = document.getElementById("session-goal");
const sessionCountdown = document.getElementById("session-countdown");
const sessionStatusTitle = document.getElementById("session-status-title");
const sessionStatusPill = document.getElementById("session-status-pill");
const sessionError = document.getElementById("session-error");
const sessionStartButton = document.getElementById("session-start");
const sessionPauseButton = document.getElementById("session-pause");
const sessionResumeButton = document.getElementById("session-resume");
const sessionEndButton = document.getElementById("session-end");
let activeSession = null;
let sessionTimer = null;

async function loadSessionProfiles() {
  try {
    const response = await fetch("/api/profiles");
    if (!response.ok) {
      throw new Error("Could not load focus profiles");
    }
    const profiles = await response.json();
    sessionProfileSelect.innerHTML = profiles
      .map((profile) => `<option value="${profile.id}">${escapeHtml(profile.name)}</option>`)
      .join("");
    if (profiles.length > 0) {
      sessionDurationInput.value = String(profiles[0].timer_duration);
    }
  } catch (error) {
    sessionError.textContent = error.message;
  }
}

sessionProfileSelect.addEventListener("change", () => {
  const profile = blockingProfiles.find(
    (item) => String(item.id) === sessionProfileSelect.value,
  );
  if (profile) {
    sessionDurationInput.value = String(profile.timer_duration);
  }
});

function formatCountdown(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function parseApiTimestamp(value) {
  const timestamp = String(value);
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(timestamp);
  return new Date(hasTimezone ? timestamp : `${timestamp}Z`);
}

function notifyExtension(message) {
  window.postMessage(
    { source: "focusguard-dashboard", ...message },
    window.location.origin,
  );
}

window.addEventListener("message", (event) => {
  if (
    event.source !== window
    || event.origin !== window.location.origin
    || event.data?.source !== "focusguard-extension"
    || event.data.type !== "SESSION_SYNC_RESULT"
  ) {
    return;
  }

  sessionError.textContent = event.data.ok
    ? "Website restrictions are active for this focus session."
    : `The browser extension could not apply restrictions: ${event.data.error || "reload the FocusGuard extension and try again."}`;
});

function renderSessionState() {
  if (!activeSession) {
    sessionCountdown.textContent = formatCountdown(Number(sessionDurationInput.value) * 60);
    sessionStatusTitle.textContent = "Ready to focus";
    sessionStatusPill.textContent = "Idle";
    sessionStartButton.hidden = false;
    sessionPauseButton.hidden = true;
    sessionResumeButton.hidden = true;
    sessionEndButton.hidden = true;
    return;
  }

  const accumulated = Number(activeSession.accumulated_seconds || 0);
  let elapsed = accumulated;
  if (activeSession.status === "running") {
    const start = parseApiTimestamp(activeSession.start_time);
    if (!Number.isNaN(start.getTime())) {
      elapsed += Math.max(0, (Date.now() - start.getTime()) / 1000);
    }
  }
  const remaining = Number(activeSession.planned_duration) * 60 - elapsed;
  sessionCountdown.textContent = formatCountdown(remaining);
  sessionStatusTitle.textContent =
    activeSession.status === "paused" ? "Session paused" : "Focus session active";
  sessionStatusPill.textContent =
    activeSession.status === "paused" ? "Paused" : "Running";
  sessionStartButton.hidden = true;
  sessionPauseButton.hidden = activeSession.status !== "running";
  sessionResumeButton.hidden = activeSession.status !== "paused";
  sessionEndButton.hidden = false;
}

async function loadActiveSession() {
  try {
    const response = await fetch("/api/sessions");
    if (!response.ok) {
      throw new Error("Could not load sessions");
    }
    const sessions = await response.json();
    activeSession = sessions.find(
      (session) => session.status === "running" || session.status === "paused",
    ) || null;
    if (activeSession) {
      sessionProfileSelect.value = String(activeSession.profile_id);
      sessionDurationInput.value = String(activeSession.planned_duration);
      sessionGoalInput.value = activeSession.goal;
      renderSessionState();
      notifyExtension({
        type: "START_SESSION",
        profileId: activeSession.profile_id,
        sessionId: activeSession.id,
        goal: activeSession.goal,
      });
    }
  } catch (error) {
    sessionError.textContent = error.message;
  }
}

sessionDurationInput.addEventListener("input", () => {
  if (!activeSession) {
    sessionCountdown.textContent =
      formatCountdown((Number(sessionDurationInput.value) || 0) * 60);
  }
});

document.getElementById("start-session-placeholder").addEventListener("click", () => {
  showPage("sessions");
});

sessionStartButton.addEventListener("click", async () => {
  sessionError.textContent = "";
  try {
    const duration = Number(sessionDurationInput.value);
    const response = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profile_id: Number(sessionProfileSelect.value),
        goal: sessionGoalInput.value,
        planned_duration: duration,
      }),
    });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.detail || "Could not start session");
    }
    activeSession = await response.json();
    localStorage.setItem("focusguard.activeSessionId", String(activeSession.id));
    sessionError.textContent =
      "Session started. Website blocking requires the FocusGuard browser extension.";
    notifyExtension({
      type: "START_SESSION",
      profileId: activeSession.profile_id,
      sessionId: activeSession.id,
      goal: activeSession.goal,
    });
    renderSessionState();
  } catch (error) {
    sessionError.textContent = error.message;
  }
});

async function updateActiveSession(action) {
  if (!activeSession) {
    return;
  }
  try {
    const response = await fetch(`/api/sessions/${activeSession.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.detail || "Could not update session");
    }
    activeSession = await response.json();
    if (action === "end" || action === "complete" || action === "interrupt") {
      activeSession = null;
      localStorage.removeItem("focusguard.activeSessionId");
      notifyExtension({ type: "END_SESSION" });
    }
    renderSessionState();
  } catch (error) {
    sessionError.textContent = error.message;
  }
}

sessionPauseButton.addEventListener("click", () => updateActiveSession("pause"));
sessionResumeButton.addEventListener("click", () => updateActiveSession("resume"));
sessionEndButton.addEventListener("click", () => {
  if (window.confirm("End this focus session?")) {
    updateActiveSession("interrupt");
  }
});

sessionTimer = window.setInterval(() => {
  if (activeSession) {
    renderSessionState();
  }
}, 1000);

loadSessionProfiles();
loadActiveSession();

const youtubeProfileSelect = document.getElementById("youtube-profile");
const youtubeChannelInput = document.getElementById("youtube-channel-input");
const youtubeChannelList = document.getElementById("youtube-channel-list");
const youtubeStatus = document.getElementById("youtube-status");
let youtubeProfiles = [];

async function loadYouTubeProfiles() {
  try {
    const response = await fetch("/api/profiles");
    if (!response.ok) {
      throw new Error("Could not load profiles");
    }
    youtubeProfiles = await response.json();
    youtubeProfileSelect.innerHTML = youtubeProfiles
      .map((profile) => `<option value="${profile.id}">${escapeHtml(profile.name)}</option>`)
      .join("");
    if (youtubeProfiles.length > 0) {
      renderYouTubeProfile(youtubeProfiles[0]);
    }
  } catch (error) {
    youtubeStatus.textContent = error.message;
  }
}

function normalizeChannelInput(value) {
  return value
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?youtube\.com\/?/i, "")
    .replace(/^https?:\/\/youtube\.com\/?/i, "")
    .replace(/\/(videos|shorts|streams|featured|playlists).*$/i, "")
    .replace(/^\/+|\/+$/g, "");
}

function renderYouTubeProfile(profile) {
  document.getElementById("youtube-filter-enabled").checked =
    profile.youtube_filter_enabled;
  document.getElementById("youtube-hide-shorts").checked =
    profile.hide_shorts;

  youtubeChannelList.innerHTML =
    profile.allowed_youtube_channels.length === 0
      ? '<p class="muted">No approved channels configured.</p>'
      : profile.allowed_youtube_channels
          .map((channel, index) => `
            <article class="managed-profile">
              <div><h3>${escapeHtml(channel)}</h3><p>Approved channel</p></div>
              <div></div>
              <div></div>
              <div class="profile-actions">
                <button class="danger-button" type="button" data-remove-youtube="${index}">
                  Remove
                </button>
              </div>
            </article>
          `)
          .join("");
  youtubeStatus.textContent = "";
}

youtubeProfileSelect.addEventListener("change", () => {
  const profile = youtubeProfiles.find(
    (item) => String(item.id) === youtubeProfileSelect.value,
  );
  if (profile) {
    renderYouTubeProfile(profile);
  }
});

async function saveYouTubeProfile(profile) {
  const payload = { ...profile };
  delete payload.id;
  delete payload.created_at;
  delete payload.updated_at;

  const response = await fetch(`/api/profiles/${profile.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const detail = await response.json();
    throw new Error(detail.detail || "Could not save YouTube settings");
  }
  const saved = await response.json();
  const index = youtubeProfiles.findIndex((item) => item.id === saved.id);
  if (index >= 0) {
    youtubeProfiles[index] = saved;
  }
  renderYouTubeProfile(saved);
  return saved;
}

document.getElementById("youtube-add-channel").addEventListener("click", async () => {
  const profile = youtubeProfiles.find(
    (item) => String(item.id) === youtubeProfileSelect.value,
  );
  if (!profile) {
    youtubeStatus.textContent = "Select a profile first.";
    return;
  }

  const channel = normalizeChannelInput(youtubeChannelInput.value);
  if (!channel) {
    youtubeStatus.textContent = "Enter a YouTube channel URL, handle, or ID.";
    return;
  }
  if (profile.allowed_youtube_channels.includes(channel)) {
    youtubeStatus.textContent = "That channel is already approved.";
    return;
  }

  try {
    await saveYouTubeProfile({
      ...profile,
      allowed_youtube_channels: [...profile.allowed_youtube_channels, channel],
      youtube_filter_enabled: document.getElementById("youtube-filter-enabled").checked,
      hide_shorts: document.getElementById("youtube-hide-shorts").checked,
    });
    youtubeChannelInput.value = "";
  } catch (error) {
    youtubeStatus.textContent = error.message;
  }
});

youtubeChannelList.addEventListener("click", async (event) => {
  const removeButton = event.target.closest("[data-remove-youtube]");
  if (!removeButton) {
    return;
  }
  const profile = youtubeProfiles.find(
    (item) => String(item.id) === youtubeProfileSelect.value,
  );
  if (!profile) {
    return;
  }
  const index = Number(removeButton.dataset.removeYoutube);
  const channels = profile.allowed_youtube_channels.filter(
    (_, channelIndex) => channelIndex !== index,
  );
  try {
    await saveYouTubeProfile({
      ...profile,
      allowed_youtube_channels: channels,
      youtube_filter_enabled: document.getElementById("youtube-filter-enabled").checked,
      hide_shorts: document.getElementById("youtube-hide-shorts").checked,
    });
  } catch (error) {
    youtubeStatus.textContent = error.message;
  }
});

document.getElementById("youtube-filter-enabled").addEventListener("change", async (event) => {
  const profile = youtubeProfiles.find(
    (item) => String(item.id) === youtubeProfileSelect.value,
  );
  if (profile) {
    try {
      await saveYouTubeProfile({
        ...profile,
        youtube_filter_enabled: event.target.checked,
      });
    } catch (error) {
      youtubeStatus.textContent = error.message;
    }
  }
});

document.getElementById("youtube-hide-shorts").addEventListener("change", async (event) => {
  const profile = youtubeProfiles.find(
    (item) => String(item.id) === youtubeProfileSelect.value,
  );
  if (profile) {
    try {
      await saveYouTubeProfile({
        ...profile,
        hide_shorts: event.target.checked,
      });
    } catch (error) {
      youtubeStatus.textContent = error.message;
    }
  }
});

loadYouTubeProfiles();

async function loadAnalytics() {
  try {
    const [weeklyResponse, monthlyResponse] = await Promise.all([
      fetch("/api/analytics/weekly"),
      fetch("/api/analytics/monthly"),
    ]);
    if (!weeklyResponse.ok || !monthlyResponse.ok) {
      throw new Error("Could not load analytics");
    }
    const weekly = await weeklyResponse.json();
    const monthly = await monthlyResponse.json();

    document.getElementById("analytics-hours").textContent =
      `${weekly.total_focus_hours}h`;
    document.getElementById("analytics-completed").textContent =
      String(weekly.completed_sessions);
    document.getElementById("analytics-completion").textContent =
      `${weekly.completion_rate}%`;

    drawDailyChart(weekly.daily_trend);
    renderDistractions(weekly.top_distractions);
    renderReportSummary("weekly-summary", weekly);
    renderReportSummary("monthly-summary", monthly);
  } catch (error) {
    document.getElementById("weekly-summary").textContent = error.message;
  }
}

function drawDailyChart(dailyTrend) {
  const canvas = document.getElementById("daily-chart");
  const context = canvas.getContext("2d");
  const width = canvas.clientWidth || 500;
  const height = canvas.height;
  canvas.width = width;
  context.clearRect(0, 0, width, height);

  if (!dailyTrend || dailyTrend.length === 0) {
    context.fillStyle = "#96a6be";
    context.fillText("No focus data", 12, 30);
    return;
  }

  const values = dailyTrend.map((day) => day.minutes);
  const maximum = Math.max(60, ...values);
  const padding = 28;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  context.strokeStyle = "#243b5b";
  context.fillStyle = "#96a6be";
  context.font = "12px Segoe UI";
  context.beginPath();
  context.moveTo(padding, height - padding);
  context.lineTo(width - padding, height - padding);
  context.stroke();

  values.forEach((value, index) => {
    const step = chartWidth / Math.max(1, values.length - 1);
    const x = padding + index * step;
    const y = height - padding - (value / maximum) * chartHeight;
    context.fillStyle = "#37c989";
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
    if (index > 0) {
      const previous = values[index - 1];
      const previousX = padding + (index - 1) * step;
      const previousY =
        height - padding - (previous / maximum) * chartHeight;
      context.strokeStyle = "#62dda9";
      context.beginPath();
      context.moveTo(previousX, previousY);
      context.lineTo(x, y);
      context.stroke();
    }
  });
}

function renderDistractions(distractions) {
  const container = document.getElementById("distraction-list");
  container.innerHTML =
    distractions.length === 0
      ? '<p class="muted">No blocked attempts recorded.</p>'
      : distractions
          .map((item) => `
            <div class="analytics-list-row">
              <span>${escapeHtml(item.domain)}</span>
              <strong>${item.attempts}</strong>
            </div>
          `)
          .join("");
}

function renderReportSummary(elementId, report) {
  document.getElementById(elementId).innerHTML = `
    <p class="muted">${escapeHtml(report.period.start)} to ${escapeHtml(report.period.end)}</p>
    <p><strong>${report.total_focus_hours} hours</strong> total focus</p>
    <p><strong>${report.completed_sessions}</strong> completed / <strong>${report.interrupted_sessions}</strong> interrupted</p>
    <p><strong>${report.blocked_attempts}</strong> blocked attempts</p>
    <p class="muted">${escapeHtml(report.recommendations[0] || "")}</p>
  `;
}

document.getElementById("analytics-refresh").addEventListener("click", loadAnalytics);
loadAnalytics();
