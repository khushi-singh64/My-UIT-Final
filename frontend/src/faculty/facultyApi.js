const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/faculty${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Could not complete the Faculty request.");
  return data;
}

export const getFacultyMembers = () => request("/");
export const createFacultyMember = (member) => request("/", { method: "POST", body: JSON.stringify(member) });
export const updateFacultyMember = (facultyId, member) => request(`/${encodeURIComponent(facultyId)}`, { method: "PUT", body: JSON.stringify(member) });
export const deleteFacultyMember = (facultyId) => request(`/${encodeURIComponent(facultyId)}`, { method: "DELETE" });

export function encodeFacultyPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error("Could not read the selected photo."));
    reader.readAsDataURL(file);
  });
}
