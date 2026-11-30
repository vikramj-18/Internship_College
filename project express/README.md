# PulseWorks

PulseWorks is a React dashboard backed by an Express task API.

## Project layout

- `src/` contains the Vite and React dashboard.
- `frontend/api.js` contains the browser API client (`GET`, `POST`, `PUT`, `PATCH`, and `DELETE`).
- `backend/server.js` contains the Express API and in-memory task store.

## Run locally

Install dependencies once:

```sh
npm install
```

Start the API and frontend in separate terminals from this directory:

```sh
npm run server
```

```sh
npm run dev
```

Vite proxies `/api` requests to `http://localhost:3000`. Task changes are kept in server memory and reset when the API process restarts.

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
