import axios from "axios";

const LEGACY_TOKEN_KEY = "pulseworks.auth.token";
const LEGACY_USER_KEY = "pulseworks.auth.user";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: { Accept: "application/json" },
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestError = new Error(
      error.response?.data?.message || error.message || "The request could not be completed.",
    );
    requestError.status = error.response?.status;
    return Promise.reject(requestError);
  },
);

async function request(path, { method = "GET", body, params } = {}) {
  const response = await api.request({ url: path, method, data: body, params });
  return response.data;
}

export function clearSession() {
  localStorage.removeItem(LEGACY_TOKEN_KEY);
  localStorage.removeItem(LEGACY_USER_KEY);
}

export async function getCurrentUser() {
  const result = await request("/auth/me");
  return result.user;
}

export function logoutUser() {
  return request("/auth/logout", { method: "POST" });
}

export async function registerUser(details) {
  const result = await request("/auth/register", { method: "POST", body: details });
  clearSession();
  return result.user;
}

export async function loginUser(credentials) {
  const result = await request("/auth/login", { method: "POST", body: credentials });
  clearSession();
  return result.user;
}

export function getDashboard() {
  return request("/dashboard");
}

export function getActivities(params = {}) {
  return request("/activities", { params });
}

export function getNotifications(params = {}) {
  return request("/notifications", { params });
}

export function markNotificationRead(activityId) {
  return request(`/notifications/${encodeURIComponent(activityId)}/read`, { method: "PATCH" });
}

export function markAllNotificationsRead() {
  return request("/notifications/read-all", { method: "PATCH" });
}

export function getTasks(params = {}) {
  return request("/tasks", { params });
}

export function getTaskComments(taskId) {
  return request(`/tasks/${encodeURIComponent(taskId)}/comments`);
}

export function addTaskComment(taskId, message) {
  return request(`/tasks/${encodeURIComponent(taskId)}/comments`, {
    method: "POST",
    body: { message },
  });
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

export function getUsers(params = {}) {
  return request("/users", { params });
}

export function createUser(user) {
  return request("/users", { method: "POST", body: user });
}

export function updateUser(userId, user) {
  return request(`/users/${encodeURIComponent(userId)}`, { method: "PUT", body: user });
}

export function deleteUser(userId) {
  return request(`/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export function updateUserRole(userId, role) {
  return request(`/users/${encodeURIComponent(userId)}/role`, { method: "PATCH", body: { role } });
}

export function getTeams(params = {}) {
  return request("/teams", { params });
}

export function getTeam(teamId) {
  return request(`/teams/${encodeURIComponent(teamId)}`);
}

export function createTeam(team) {
  return request("/teams", { method: "POST", body: team });
}

export function updateTeam(teamId, team) {
  return request(`/teams/${encodeURIComponent(teamId)}`, { method: "PUT", body: team });
}

export function deleteTeam(teamId) {
  return request(`/teams/${encodeURIComponent(teamId)}`, { method: "DELETE" });
}

export function getProjects(params = {}) {
  return request("/projects", { params });
}

export function getProject(projectId) {
  return request(`/projects/${encodeURIComponent(projectId)}`);
}

export function createProject(project) {
  return request("/projects", { method: "POST", body: project });
}

export function updateProject(projectId, project) {
  return request(`/projects/${encodeURIComponent(projectId)}`, { method: "PUT", body: project });
}

export function deleteProject(projectId) {
  return request(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
}

export function summarizeTaskDescription(description) {
  return request("/tasks/summarize", { method: "POST", body: { description } });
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

export function getTaskReportUrl(taskId) {
  return request(`/tasks/${encodeURIComponent(taskId)}/report`);
}
