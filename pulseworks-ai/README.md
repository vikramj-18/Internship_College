# PulseWorks AI

A full-stack task dashboard built with React, Vite, Express, Zod, and JSON file persistence.

## Development

1. Run `npm install`.
2. Run `npm run dev:full`.
3. Open `http://localhost:5174`.

The frontend runs on port 5174 and proxies `/api` requests to the Express API on port 3000.

## Production

1. Run `npm run build`.
2. Run `npm start`.
3. Open `http://localhost:3000`.

## API

- `GET /api/health` - API status
- `GET /api/tasks` - list tasks
- `POST /api/tasks` - create a task
- `PATCH /api/tasks/:id` - update or complete a task
- `DELETE /api/tasks/:id` - delete a task

Tasks are persisted in `data/tasks.json`. Both the task form and API validate payloads.
