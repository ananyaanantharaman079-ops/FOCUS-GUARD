const backendStatus = document.getElementById("backend-status");
const profileSelect = document.getElementById("active-profile");
const activeProfileName = document.getElementById("active-profile-name");
const API_BASE = window.FOCUSGUARD_API_BASE;

async function checkBackend() {
  try {
    const response = await fetch(`${API_BASE}/api/health`);
    if (!response.ok) {
      throw new Error(`Backend returned ${response.status}`);
    }

    const data = await response.json();
    backendStatus.textContent = `Backend online - ${data.version}`;
    backendStatus.className = "status online";
  } catch (error) {
    backendStatus.textContent = "Backend offline";
    backendStatus.className = "status offline";
  }
}

document.getElementById("open-dashboard").addEventListener("click", () => {
  chrome.tabs.create({
    url: `${API_BASE}/dashboard`,
  });
});

checkBackend();
loadProfiles();

async function loadProfiles() {
  try {
    const response = await fetch(`${API_BASE}/api/profiles`);
    if (!response.ok) {
      throw new Error("Could not load profiles");
    }
    const profiles = await response.json();
    profileSelect.innerHTML = profiles
      .map((profile) => `<option value="${profile.id}">${escapeHtml(profile.name)}</option>`)
      .join("");

    const state = await chrome.storage.local.get(["activeProfileId", "activeProfile"]);
    if (state.activeProfileId) {
      profileSelect.value = String(state.activeProfileId);
      activeProfileName.textContent = state.activeProfile?.name || "Active focus profile";
    } else if (profiles.length > 0) {
      profileSelect.value = String(profiles[0].id);
      activeProfileName.textContent = "No active focus profile";
    }
  } catch (error) {
    profileSelect.innerHTML = '<option value="">Profiles unavailable</option>';
  }
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

profileSelect.addEventListener("change", async () => {
  if (!profileSelect.value) {
    return;
  }

  const profileId = Number(profileSelect.value);
  activeProfileName.textContent = "Activating profile...";
  chrome.runtime.sendMessage(
    { type: "APPLY_PROFILE", profileId },
    (response) => {
      if (chrome.runtime.lastError || !response?.ok) {
        activeProfileName.textContent = "Could not activate profile";
        return;
      }
      activeProfileName.textContent = response.profile.name;
    },
  );
});
