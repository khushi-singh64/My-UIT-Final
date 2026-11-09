const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
const createMessageId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

async function messageRequest(pathPart, options = {}) {
  const path = pathPart ? `/${pathPart}` : "";
  const response = await fetch(`${API_URL}/messages${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load messages.");
  return data;
}

export function getMessages(userId) {
  return messageRequest(encodeURIComponent(userId));
}

export function getInbox() {
  return messageRequest("");
}

export function sendMessage(userId, text, clientMessageId = createMessageId()) {
  return messageRequest(encodeURIComponent(userId), { method: "POST", body: JSON.stringify({ text, clientMessageId }) });
}

export function clearConversation(userId) {
  return messageRequest(`${encodeURIComponent(userId)}/clear`, { method: "DELETE" });
}

export function deleteConversation(userId) {
  return messageRequest(`${encodeURIComponent(userId)}/delete`, { method: "DELETE" });
}

export function sharePostMessage(userId, postId) {
  return messageRequest(encodeURIComponent(userId), { method: "POST", body: JSON.stringify({ text: "Shared a post with you", sharedPostId: postId }) });
}
