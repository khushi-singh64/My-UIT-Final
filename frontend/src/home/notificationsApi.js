const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/notifications${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}`, ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load notifications.");
  return data;
}

export const getNotifications = () => request("/");
export const markNotificationRead = (id) => request(`/${encodeURIComponent(id)}/read`, { method: "PATCH" });
export const markAllNotificationsRead = () => request("/read-all", { method: "PATCH" });
