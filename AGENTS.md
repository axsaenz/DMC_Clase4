# Agent notes

## Commands

- Install dependencies with `npm install`.
- Run with `npm start`; use `npm run dev` for Node watch mode.
- `package.json` defines only `start` and `dev`; do not guess `test`, `lint`, `typecheck`, or `format` scripts.

## Wiring

- `src/server.js` is the entrypoint. It serves `public/` statically and mounts the `/api/tasks` and `/api/categories` routers.
- `public/index.html` loads `public/app.js`; the frontend calls `/api/tasks` and `/api/categories`.
- `src/db.js` owns the SQLite connection used by both routers.

## Data and configuration

- Loading `src/db.js` is mutating: it creates `data/todo.db` when needed, creates the categories/tasks/subtasks schema, and seeds categories when none exist.
- `.gitignore` ignores `data/*.db` and `.env`; do not treat either as tracked source.
- `PORT` defaults to `3000`.
- Telegram is optional: `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` must both be set for notifications. Notifications run on task creation and when a task changes from incomplete to complete.
- `src/services/telegram.js` uses global `fetch`; the Node runtime must provide it.
