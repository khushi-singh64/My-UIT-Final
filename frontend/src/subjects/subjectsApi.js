const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");
async function request(path, options = {}) {
  const response = await fetch(`${API_URL}/subjects${path}`, { ...options, headers: { Authorization: `Bearer ${localStorage.getItem("token") || ""}`, ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Could not complete the subject request.");
  return data;
}
export const getSubjects = (filters) => request(`?${new URLSearchParams(filters)}`);
export const getSubject = (id) => request(`/${id}`);
export const getMyUploads = () => request("/my-uploads");
export const createSubject = (subject) => request("/", { method: "POST", body: JSON.stringify(subject) });
export const addMaterials = (id, files) => request(`/${id}/materials`, { method: "POST", body: JSON.stringify({ files }) });
export const deleteMaterial = (subjectId, materialId) => request(`/${subjectId}/materials/${materialId}`, { method: "DELETE" });

export function encodeFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}
