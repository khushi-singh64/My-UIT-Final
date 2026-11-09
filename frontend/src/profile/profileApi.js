const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function profileRequest(path, options = {}) {
  const token = localStorage.getItem("token");
  let response;
  try {
    response = await fetch(`${API_URL}/profile${path}`, {
      ...options,
      signal: options.signal || AbortSignal.timeout(15000),
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new Error("Profile request timed out. Please try again.");
    }
    throw new Error("Unable to reach the profile service. Please try again.");
  }
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Unable to load the profile.");
  }

  return data;
}

export function getMyProfile() {
  return profileRequest("/me");
}

export function getFollowing() { return profileRequest("/following"); }

export function getSuggestedUsers({ limit = 6, skip = 0 } = {}) {
  const query = new URLSearchParams({ limit: String(limit), skip: String(skip) });
  return profileRequest(`/suggested-users?${query}`);
}

export function searchUsers(query, { signal } = {}) {
  const params = new URLSearchParams({ q: query });
  return profileRequest(`/search?${params}`, { signal });
}

export function getProfile(userId) {
  return profileRequest(`/${encodeURIComponent(userId)}`);
}

export function followProfile(userId) {
  return profileRequest(`/${encodeURIComponent(userId)}/follow`, { method: "PUT" });
}

export function unfollowProfile(userId) {
  return profileRequest(`/${encodeURIComponent(userId)}/follow`, { method: "DELETE" });
}

export function saveMyProfile(profile) {
  return profileRequest("/me", {
    method: "PUT",
    body: JSON.stringify(profile),
  });
}
