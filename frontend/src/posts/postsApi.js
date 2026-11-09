const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function eventRequest(path, options = {}) {
  const response = await fetch(`${API_URL}/events${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(localStorage.getItem("token") ? { Authorization: `Bearer ${localStorage.getItem("token")}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to complete the Event request.");
  return data;
}

export function getEvents({ creatorId, category } = {}) {
  const params = new URLSearchParams();
  if (creatorId) params.set("creator", creatorId);
  if (category) params.set("category", category);
  const query = params.size ? `?${params}` : "";
  return eventRequest(`/${query}`);
}

export function getUpcomingEvents() {
  return eventRequest("/upcoming");
}

export function publishEvent(event) {
  return eventRequest("/", { method: "POST", body: JSON.stringify(event) });
}

export function updateAnnouncement(eventId, announcement) {
  return eventRequest(`/${encodeURIComponent(eventId)}`, { method: "PUT", body: JSON.stringify(announcement) });
}

export function toggleEventLike(eventId) {
  return eventRequest(`/${encodeURIComponent(eventId)}/like`, { method: "POST" });
}

export function getEventComments(eventId) {
  return eventRequest(`/${encodeURIComponent(eventId)}/comments`);
}

export function addEventComment(eventId, text) {
  return eventRequest(`/${encodeURIComponent(eventId)}/comments`, {
    method: "POST", body: JSON.stringify({ text }),
  });
}

export function deleteEvent(eventId) {
  return eventRequest(`/${encodeURIComponent(eventId)}`, { method: "DELETE" });
}
