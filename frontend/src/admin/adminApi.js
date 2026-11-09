const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/admin${path}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(localStorage.getItem("token") ? { Authorization: `Bearer ${localStorage.getItem("token")}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Admin request failed.");
  return data;
}

export const getAdminUsers = () => request("/users");
export const updateAdminUser = (id, action) => request(`/users/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ action }) });
export const getAdminPosts = () => request("/posts");
export const removeAdminPost = (id) => request(`/posts/${encodeURIComponent(id)}`, { method: "DELETE" });
export const getAdminCommunities = () => request("/communities");
export const removeAdminCommunity = (id) => request(`/communities/${encodeURIComponent(id)}`, { method: "DELETE" });
