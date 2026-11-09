const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API_URL}/clubs${path}`, {
    ...options,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Club Community request failed.");
  return result;
}

export const listCommunities = () => request("/");
export const getTrendingCommunities = () => request("/trending");
export const createCommunity = (data) => request("/", { method: "POST", body: JSON.stringify(data) });
export const getCommunity = (id) => request(`/${encodeURIComponent(id)}`);
export const joinCommunity = (id) => request(`/${encodeURIComponent(id)}/join`, { method: "POST", body: JSON.stringify({}) });
export const updateCommunity = (id, data) => request(`/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteCommunity = (id) => request(`/${encodeURIComponent(id)}`, { method: "DELETE" });
export const toggleAdmin = (id, userId) => request(`/${encodeURIComponent(id)}/admins/${encodeURIComponent(userId)}`, { method: "PUT", body: JSON.stringify({}) });
export const removeMember = (id, userId) => request(`/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
export const getMessages = (id) => request(`/${encodeURIComponent(id)}/messages`);
export const sendMessage = (id, data) => request(`/${encodeURIComponent(id)}/messages`, { method: "POST", body: JSON.stringify(data) });
export function streamUrl(id) {
  const token = encodeURIComponent(localStorage.getItem("token") || "");
  return `${API_URL}/clubs/${encodeURIComponent(id)}/stream?token=${token}`;
}
export async function getAttachment(url) {
  const response = await fetch(`${API_URL.replace(/\/api$/, "")}${url}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}` } });
  if (!response.ok) throw new Error("Attachment is unavailable.");
  return response.blob();
}
