const TOKEN_KEY = "pulseworks.auth.token";
const USER_KEY = "pulseworks.auth.user";

async function request(path, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
  const isFormData = body instanceof FormData;
  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function storeSession({ token, user }) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getStoredUser() {
  const user = localStorage.getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function hasSession() {
  return Boolean(localStorage.getItem(TOKEN_KEY));
}

export async function registerUser(details) {
  const result = await request("/auth/register", { method: "POST", body: details });
  storeSession(result);
  return result.user;
}

export async function loginUser(credentials) {
  const result = await request("/auth/login", { method: "POST", body: credentials });
  storeSession(result);
  return result.user;
}

export function getTasks() {
  return request("/tasks");
}

export function summarizeTaskDescription(description) {
  return request("/tasks/summarize", {
    method: "POST",
    body: { description },
  });
}

function taskRequestBody(task, report) {
  if (!report) return task;
  const body = new FormData();
  for (const [field, value] of Object.entries(task)) {
    body.append(field, String(value));
  }
  body.append("report", report);
  return body;
}

export function createTask(task, report) {
  return request("/tasks", { method: "POST", body: taskRequestBody(task, report) });
}

export function updateTask(taskId, updates, report) {
  return request(`/tasks/${encodeURIComponent(taskId)}`, {
    method: "PUT",
    body: taskRequestBody(updates, report),
  });
}

export function deleteTask(taskId) {
  return request(`/tasks/${encodeURIComponent(taskId)}`, { method: "DELETE" });
}

export function getUsers() {
  return request("/users");
}

export function getTaskReportUrl(taskId) {
  return request(`/tasks/${encodeURIComponent(taskId)}/report`);
}
