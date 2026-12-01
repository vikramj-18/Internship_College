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

```sh
npm run server
```

```sh
npm run dev
```

Vite proxies `/api` requests to `http://localhost:3000`. Task changes are stored in the `pulseworks` database and persist when the API process restarts. The first API startup seeds the database with the example tasks if the task collection is empty.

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
| `GET` | `/api/tasks` | List tasks |
| `GET` | `/api/tasks/:id` | Read one task |
| `POST` | `/api/tasks` | Create a task |
| `PUT` | `/api/tasks/:id` | Replace a task |
| `PATCH` | `/api/tasks/:id` | Update selected task fields |
| `DELETE` | `/api/tasks/:id` | Delete a task |

Tasks use `{ "id": 1, "title": "Example", "completed": false, "userId": 1 }`. Creating a task requires a non-empty `title`; `completed` defaults to `false` and `userId` defaults to `1`. Replacing a task with `PUT` requires all fields except `id`.

Run the frontend checks with:

```sh
npm run lint
npm run build
```
