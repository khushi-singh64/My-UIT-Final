const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

async function request(path, payload) {
  const response = await fetch(`${API_URL}/auth/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export function requestOtp(email) {
  return request("forgot-password", {
    email,
  });
}

export function verifyOtp(email, otp) {
  return request("verify-otp", {
    email,
    otp,
  });
}

export function resetPassword(payload) {
  return request("reset-password", payload);
}
