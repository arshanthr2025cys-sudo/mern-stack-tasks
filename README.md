# PulseWorks Auth and Workspace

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
- To bootstrap an administrator, first register the account. Set `ADMIN_EMAIL` in `.env` to that account's email and restart the API; the account is promoted to `Admin`. Admins can change roles from the Team page.
- Admins can view all users/tasks, create and update any task, and delete tasks. Managers can view employee details, create tasks, assign employees, and update tasks they created or tasks assigned to them. Employees can view only tasks assigned to their account and may change task status only. Only Admins can delete tasks.

## REST endpoints

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, and `GET /api/auth/me`
- `GET /api/users` (Admin: all users; Manager: employees), `PATCH /api/users/:userId/role` (Admin only)
- `GET /api/tasks` (role-scoped), `POST /api/tasks` (Admin/Manager), `PUT /api/tasks/:taskId` (role/task-scoped), and `DELETE /api/tasks/:taskId` (Admin only)

Import the [PulseWorks RBAC Postman collection](./postman/PulseWorks-Backend-RBAC.postman_collection.json), set its Admin and test-account variables, and run requests in order. Bootstrap the Admin first as described above; register fresh Manager and Employee emails for each collection run. The collection captures role-specific cookies and asserts `HttpOnly`, `SameSite=Lax`, 401/403 responses, task scoping, and logout cookie expiry. Requests use `http://localhost:8080/api`; the no-cookie checks use `127.0.0.1` to avoid Postman's cookie jar.

Task forms include a Gemini assistant that can suggest a concise summary of the description. Set `GEMINI_API_KEY` in `.env` using a key from Google AI Studio, then restart the API. The key stays on the server; task descriptions are sent to Gemini only when a user explicitly clicks **Summarize with Gemini**. Summaries are suggestions and are not saved until the user submits the task form.

## MongoDB collections

- `users`: name, normalized email, password hash, role, and timestamps. Passwords are never stored in plain text.
- `tasks`: task title, description, assignee user ID, deadline, priority, status, Cloudinary report metadata, creator user ID, and timestamps.

User endpoints never return password hashes. `.env` is ignored by Git; commit `.env.example` only.
