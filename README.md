# PulseWorks AI — Management Workspace

## Run locally

1. Start MongoDB and make sure it listens at `127.0.0.1:27017`.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set a private `JWT_SECRET`, your Cloudinary credentials, and a Gemini API key.
4. Run `npm run dev`. The Vite app is available at `http://localhost:8080`; the API starts on port `3001` and connects to the `pulseworks` database by default.

Set `MONGODB_URI` in `.env` to use a different MongoDB deployment. Report uploads require the Cloudinary cloud name, API key, and API secret in `.env`. Reports are uploaded privately; the API issues short-lived signed links to authorized task users. Each task supports one optional PDF, PNG, or JPG report, up to 10 MB. Do not commit `.env` or put service credentials in frontend code.

## Authentication and roles

- Login and registration issue a seven-day JWT in the `pulseworks_token` HttpOnly cookie. The cookie uses `SameSite=Lax`; `Secure` is enabled when `NODE_ENV=production`. The browser never receives the JWT in JSON or stores it in local storage.
- `POST /api/auth/logout` clears the cookie. Protected routes return `401` when the cookie is missing or invalid and `403` when the account role is not permitted.
- New accounts are `Employee` by default; the public registration endpoint ignores any requested role.
- To bootstrap an administrator, first register the account. Set `ADMIN_EMAIL` in `.env` to that account's email and restart the API; the account is promoted to `Admin`. Admins manage accounts from **Users**.
- Admins manage users and teams and can access all projects and tasks. Managers can view employees in teams they lead, manage their projects and related tasks, and assign team members. Employees can view their teams and projects and access only tasks assigned to them; they may update task status only.

## REST endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`
- Users: `GET /api/users` (Admin: all; Manager: team employees), `POST /api/users`, `PUT /api/users/:userId`, `PATCH /api/users/:userId/role`, and `DELETE /api/users/:userId` (writes Admin only; paginated search/filter via `q`, `role`, `active`, `page`, and `limit`).
- Teams: `GET /api/teams` and `GET /api/teams/:teamId` (role-scoped); `POST /api/teams`, `PUT /api/teams/:teamId`, and `DELETE /api/teams/:teamId` (Admin only). Team membership rejects duplicate members.
- Projects: role-scoped `GET /api/projects` and `GET /api/projects/:projectId`; Admin/Manager `POST /api/projects`, `PUT /api/projects/:projectId`, and scoped `DELETE /api/projects/:projectId`. Project progress is calculated from completed tasks.
- Tasks: role-scoped `GET /api/tasks`; Admin/Manager `POST /api/tasks`; scoped `PUT /api/tasks/:taskId` and `DELETE /api/tasks/:taskId` for Admin/Manager. Employees can update only the status of their assigned tasks. Tasks support project/team references, deadline, Low/Medium/High priority, Pending/In Progress/In Review/Completed status, and an optional private report.
- `GET /api/dashboard` returns role-scoped user, team, project, task, overdue, and project-progress metrics. List endpoints return `{ items, pagination }` and support `page`/`limit` (maximum 100); list search and status/priority filters are available where applicable.

Import the [Task 15 management Postman collection](./postman/PulseWorks-Task-15-Management.postman_collection.json), set the Admin email/password and fresh Manager/Employee emails/passwords, then run its requests in order. Bootstrap the Admin first as described above. The collection creates test users, a team, a project, and an assigned task; it exercises role-scoped reads and updates, 401/403 responses, and removes its test records at the end. Requests use `http://localhost:8080/api`; no-cookie checks use `127.0.0.1` to avoid Postman's cookie jar. The [cookie-auth collection](./postman/PulseWorks-Backend-RBAC.postman_collection.json) remains available for focused Task 13 checks.

Task forms include a Gemini assistant that can suggest a concise summary of the description. Set `GEMINI_API_KEY` in `.env` using a key from Google AI Studio, then restart the API. The key stays on the server; task descriptions are sent to Gemini only when a user explicitly clicks **Summarize with Gemini**. Summaries are suggestions and are not saved until the user submits the task form.

## MongoDB collections

- `users`: normalized email, password hash, role, active state, and timestamps. Passwords are never stored in plain text.
- `teams`: name, description, Manager leader, Employee members, and creator.
- `projects`: name, description, start/end dates, Manager, teams, status, and creator.
- `tasks`: title, description, assignee, team/project references, deadline, priority, status, private Cloudinary report metadata, creator, and timestamps.

User endpoints never return password hashes. `.env` is ignored by Git; commit `.env.example` only.
