# PulseWorks

PulseWorks is a React dashboard backed by an Express task API.

## Project layout

- `src/` contains the Vite and React dashboard.
- `frontend/api.js` contains the browser API client (`GET`, `POST`, `PUT`, `PATCH`, and `DELETE`).
- `backend/server.js` contains the Express API and MongoDB-backed task store.

## Run locally

Install dependencies once:

```sh
npm install
```

Create a `.env` file in this directory with your MongoDB connection string, then start the API and frontend in separate terminals:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/pulseworks
```

The provided `.env.example` shows the expected format. Keep your real connection string in `.env`; it is ignored by Git.

Set `JWT_SECRET` to a unique random value of at least 32 characters. Generate one in PowerShell with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Copy the output into `.env` as `JWT_SECRET=...`. The API refuses to start without a valid secret. Sign-in uses a seven-day, HTTP-only, same-site cookie; passwords are hashed with bcrypt. Registration and login are rate limited.

## Roles and admin bootstrap

Every new account is a `member` by default. Members can manage their own tasks and files. Admins can manage user roles and access all tasks and files.

To bootstrap the first admin, set `ADMIN_EMAIL` to the admin account email and `ADMIN_BOOTSTRAP_TOKEN` to a separate random value of at least 32 characters in the server `.env`. Both settings are required together. Register using that email and supply the token in the optional admin bootstrap field. This token is checked only for the configured email, and bootstrap is refused once an admin exists. Subsequent public registrations always create members. Admins can promote/demote accounts from the Admin page; the configured bootstrap admin and the last remaining admin cannot be demoted.

Generate the bootstrap token with the same `node:crypto` command, but use a different value from `JWT_SECRET`.

Add your Cloudinary credentials to the same `.env` file to enable uploads:

```env
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

These credentials stay on the backend and must never be added to frontend code or committed. Uploads accept one file up to 10 MB. Cloudinary stores the file, and MongoDB stores its secure URL and metadata.

## AI task summaries

Configure `OPENAI_API_KEY` in the server `.env` to enable the on-demand task summary on the Tasks page. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`. The API key is used only by the backend and must never be added to frontend code or committed.

Summaries use the signed-in user's accessible tasks (admins can summarize workspace tasks), with at most the 50 newest task IDs sent to OpenAI. Task titles are sent to OpenAI for processing. The endpoint is limited to five requests per authenticated account every 15 minutes; the default rate-limit store is in memory and resets when the server restarts.

## Authentication

Users can register with an email address and a password of at least 8 characters (up to bcrypt's 72-byte limit), then sign in and sign out from the dashboard. Tasks and file records are scoped to the signed-in account. Existing records without an owner are assigned to the first account that registers or signs in after this update.

Signed-in members can also open **Activity** to follow task and file changes and use the shared workspace chat. Activity and chat history are stored in MongoDB and are visible to every authenticated workspace account. Socket.io authenticates connections using the same HTTP-only session cookie as the API; chat messages are limited to 1,000 characters and 20 messages per account per minute. The Vite development server proxies the Socket.io websocket to the API.

```sh
npm run server
```

```sh
npm run dev
```

Vite proxies `/api` requests to `http://localhost:3000`. Task changes are stored in the `pulseworks` database and persist when the API process restarts. The first account to register or sign in receives the example tasks if the database has no tasks yet.

The server loads `MONGODB_URI` from `.env` and defaults to `mongodb://127.0.0.1:27017/pulseworks` when it is unset. You can also override it in the shell. For example, in PowerShell:

```powershell
$env:MONGODB_URI = "mongodb+srv://<username>:<password>@<cluster>/pulseworks"
npm run server
```

Keep deployment credentials out of source control.

## API routes

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check API availability |
| `POST` | `/api/auth/register` | Create an account and sign in |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Get the signed-in account |
| `GET` | `/api/activity` | Read the latest authenticated workspace activity (up to 100 items) |
| `GET` | `/api/chat/messages` | Read the latest authenticated workspace chat messages (up to 100 items) |
| `GET` | `/api/admin/users` | Admin-only list of user accounts and roles |
| `PATCH` | `/api/admin/users/:id/role` | Admin-only role change (`admin` or `member`) |
| `GET` | `/api/tasks` | List tasks |
| `POST` | `/api/ai/tasks/summarize` | Generate a rate-limited AI summary of accessible tasks |
| `GET` | `/api/tasks/:id` | Read one task |
| `POST` | `/api/tasks` | Create a task |
| `PUT` | `/api/tasks/:id` | Replace a task |
| `PATCH` | `/api/tasks/:id` | Update selected task fields |
| `DELETE` | `/api/tasks/:id` | Delete a task |
| `GET` | `/api/files` | List uploaded files |
| `GET` | `/api/files/:id` | Read uploaded file metadata |
| `POST` | `/api/files` | Upload a file using multipart field `file` |
| `PUT` | `/api/files/:id` | Replace file metadata (`name`, `description`) |
| `PATCH` | `/api/files/:id` | Update selected file metadata |
| `DELETE` | `/api/files/:id` | Delete the Cloudinary asset and MongoDB record |

Tasks use `{ "id": 1, "title": "Example", "completed": false, "userId": 1 }`. Creating a task requires a non-empty `title`; `completed` defaults to `false` and `userId` defaults to `1`. Replacing a task with `PUT` requires all fields except `id`.

File uploads optionally accept `name` and `description` multipart fields. Updating a file changes its display name and description; the uploaded asset remains in Cloudinary.

Socket.io uses the same authenticated session cookie. Clients receive `activity:new`, `chat:new`, and `workspace:presence` events; send a chat message with `chat:send` and an acknowledgement callback.

Run the frontend checks with:

```sh
npm run lint
npm run build
```
