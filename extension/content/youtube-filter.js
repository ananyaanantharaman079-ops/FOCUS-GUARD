const YOUTUBE_RESTRICTION_CLASS = "focusguard-youtube-restricted";

let approvedChannels = [];
let filterEnabled = false;
let hideShorts = true;
let currentProfileId = null;
let settingsLoaded = false;
let watchPageRestricted = false;
let applyScheduled = false;
const pendingMedia = new Set();

function normalizeChannel(value) {
  return String(value || "")
    .trim()
    .replace(/^https?:\/\/(www\.|m\.)?youtube\.com/i, "")
    .replace(/^https?:\/\/youtube\.com/i, "")
    .replace(/\/(videos|shorts|streams|featured|playlists).*$/i, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/^@/, "@")
    .toLowerCase();
}

function channelIdentityFromUrl(url) {
  try {
    const parsed = new URL(url, location.origin);
    if (!parsed.hostname.includes("youtube.com")) {
      return "";
    }
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
    if (path.startsWith("channel/")) {
      return normalizeChannel(path);
    }
    if (path.startsWith("@")) {
      return normalizeChannel(path);
    }
    if (path.startsWith("c/") || path.startsWith("user/")) {
      return normalizeChannel(path);
    }
  } catch (error) {
    return "";
  }
  return "";
}

async function loadYouTubeSettings() {
  const state = await chrome.storage.local.get([
    "activeProfile",
    "activeProfileId",
  ]);
  const profile = state.activeProfile;
  filterEnabled = Boolean(profile?.youtube_filter_enabled);
  hideShorts = profile?.hide_shorts !== false;
  approvedChannels = (profile?.allowed_youtube_channels || [])
    .map(normalizeChannel)
    .filter(Boolean);
  currentProfileId = state.activeProfileId;
}

function watchPageActive() {
  return location.pathname.startsWith("/watch");
}

function pauseWatchMedia() {
  document.querySelectorAll("video, audio").forEach((media) => {
    if (!media.paused) {
      pendingMedia.add(media);
      media.pause();
    }
  });
}

function resumePendingMedia() {
  const mediaToResume = [...pendingMedia];
  pendingMedia.clear();
  mediaToResume.forEach((media) => {
    if (media.isConnected && media.paused) {
      const playback = media.play();
      if (playback && typeof playback.catch === "function") {
        playback.catch(() => {});
      }
    }
  });
}

document.addEventListener("play", (event) => {
  const media = event.target;
  if (!(media instanceof HTMLMediaElement) || !watchPageActive()) {
    return;
  }

  const waitingForVerification = !settingsLoaded;
  const unapprovedWatchPage =
    filterEnabled && approvedChannels.length > 0 && watchPageRestricted;
  if (waitingForVerification || unapprovedWatchPage) {
    pendingMedia.add(media);
    media.pause();
  }
}, true);

function isApprovedIdentity(identity) {
  if (!identity) {
    return false;
  }
  const normalized = normalizeChannel(identity);
  return approvedChannels.includes(normalized);
}

function verifiedChannelIdentity() {
  const channelLinks = [
    ...document.querySelectorAll(
      "a[href^='/channel/'], a[href^='/@'], a[href^='/c/'], a[href^='/user/']",
    ),
  ];

  for (const link of channelLinks) {
    const identity = channelIdentityFromUrl(link.href);
    if (identity) {
      const nearby = link.closest("#top-row, #above-the-fold, ytd-watch-metadata");
      if (nearby) {
        return identity;
      }
    }
  }

  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical?.href) {
    const identity = channelIdentityFromUrl(canonical.href);
    if (identity) {
      return identity;
    }
  }

  const channelIdMeta = document.querySelector('meta[itemprop="channelId"], meta[itemprop="identifier"]');
  if (channelIdMeta?.content) {
    return normalizeChannel(`channel/${channelIdMeta.content}`);
  }
  return "";
}

function hideElement(element) {
  if (element && !element.classList.contains(YOUTUBE_RESTRICTION_CLASS)) {
    element.classList.add(YOUTUBE_RESTRICTION_CLASS);
  }
}

function applyShortsFilter() {
  if (!filterEnabled || !hideShorts) {
    return;
  }

  document.querySelectorAll(
    'a[href*="/shorts/"], ytd-reel-shelf-renderer, ytd-shorts, yt-chip-cloud-chip-renderer',
  ).forEach((element) => {
    hideElement(element.closest("ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer") || element);
  });
}

function blockUnapprovedCards() {
  if (!filterEnabled || approvedChannels.length === 0) {
    return;
  }

  const cards = document.querySelectorAll(
    "ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer",
  );

  cards.forEach((card) => {
    const channelLink = card.querySelector(
      'a[href^="/channel/"], a[href^="/@"], a[href^="/c/"], a[href^="/user/"]',
    );
    if (!channelLink) {
      hideElement(card);
      return;
    }
    const identity = channelIdentityFromUrl(channelLink.href);
    if (!isApprovedIdentity(identity)) {
      hideElement(card);
    }
  });
}

function restrictWatchPage() {
  const shouldRestrict =
    filterEnabled && approvedChannels.length > 0 && watchPageActive();
  if (!shouldRestrict) {
    const wasRestricted = watchPageRestricted;
    watchPageRestricted = false;
    document.getElementById("focusguard-youtube-block")?.remove();
    if (settingsLoaded && (wasRestricted || !filterEnabled || approvedChannels.length === 0)) {
      resumePendingMedia();
    }
    return;
  }

  const identity = verifiedChannelIdentity();
  if (identity && isApprovedIdentity(identity)) {
    watchPageRestricted = false;
    document.getElementById("focusguard-youtube-block")?.remove();
    resumePendingMedia();
    return;
  }

  watchPageRestricted = true;
  pauseWatchMedia();
  if (!document.querySelector("#focusguard-youtube-block")) {
    if (!document.body) {
      return;
    }
    const blocker = document.createElement("div");
    blocker.id = "focusguard-youtube-block";
    blocker.innerHTML = `
      <h1>YouTube video restricted</h1>
      <p>FocusGuard could not verify that this video belongs to an approved channel.</p>
      <a href="/results?search_query=">Open YouTube search</a>
    `;
    document.body.append(blocker);
  }
}

function applyFilter() {
  applyShortsFilter();
  blockUnapprovedCards();
  restrictWatchPage();
}

function installStyle() {
  if (!document.documentElement || document.getElementById("focusguard-youtube-style")) {
    return;
  }
  const style = document.createElement("style");
  style.id = "focusguard-youtube-style";
  style.textContent = `
    .${YOUTUBE_RESTRICTION_CLASS} { display: none !important; }
    #focusguard-youtube-block {
      position: fixed; inset: 0; z-index: 2147483647;
      display: grid; place-content: center; gap: 12px;
      padding: 32px; background: #081426; color: #fff; text-align: center;
    }
    #focusguard-youtube-block a { color: #62dda9; }
  `;
  document.documentElement.append(style);
}

function scheduleApplyFilter() {
  if (applyScheduled) {
    return;
  }
  applyScheduled = true;
  requestAnimationFrame(() => {
    applyScheduled = false;
    installStyle();
    applyFilter();
  });
}

loadYouTubeSettings().then(() => {
  settingsLoaded = true;
  applyFilter();
  const observer = new MutationObserver(scheduleApplyFilter);
  observer.observe(document, {
    childList: true,
    subtree: true,
  });

  window.addEventListener("yt-navigate-start", () => {
    if (filterEnabled && approvedChannels.length > 0) {
      watchPageRestricted = true;
      pauseWatchMedia();
    }
  });
  window.addEventListener("yt-navigate-finish", scheduleApplyFilter);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && (changes.activeProfile || changes.activeProfileId)) {
    settingsLoaded = false;
    loadYouTubeSettings().then(() => {
      settingsLoaded = true;
      applyFilter();
    });
  }
});

installStyle();
