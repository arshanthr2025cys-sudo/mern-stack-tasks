# PulseWorks Auth and Workspace

## Run locally

1. Start MongoDB and make sure it listens at `127.0.0.1:27017`.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and set a private `JWT_SECRET`, your Cloudinary credentials, and a Gemini API key.
4. Run `npm run dev`. The Vite app is available at `http://localhost:8080`; the API starts on port `3001` and connects to the `pulseworks` database by default.

Set `MONGODB_URI` in `.env` to use a different MongoDB deployment. Report uploads require the Cloudinary cloud name, API key, and API secret in `.env`. Reports are uploaded privately; the API issues short-lived signed links to authenticated task owners. Each task supports one optional PDF, PNG, or JPG report, up to 10 MB. Do not commit `.env` or put service credentials in frontend code.

Task forms include a Gemini assistant that can suggest a concise summary of the description. Set `GEMINI_API_KEY` in `.env` using a key from Google AI Studio, then restart the API. The key stays on the server; task descriptions are sent to Gemini only when a user explicitly clicks **Summarize with Gemini**. Summaries are suggestions and are not saved until the user submits the task form.

## MongoDB collections

- `users`: name, normalized email, password hash, and timestamps. Passwords are never stored in plain text.
- `tasks`: task title, description, assignee, deadline, priority, status, Cloudinary report metadata, owner user ID, and timestamps.

Task endpoints only return and modify tasks owned by the signed-in user. The authenticated team list returns user names and email addresses, but never password hashes.
