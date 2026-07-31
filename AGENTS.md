# Repository guidance

## Commands

- Install the locked dependencies with `npm ci`.
- Run the server with `npm run start`.
- Run the watch-mode server with `npm run dev`.

## Structure

- `src/server.js` is the CommonJS Express entrypoint. It serves `public/` as static files and mounts `/api/tasks` to `src/routes/tasks.js` and `/api/categories` to `src/routes/categories.js`.
- `public/index.html` and `public/app.js` are the browser client; the client calls those two API roots.
- `src/db.js` creates `data/` when needed, opens `data/todo.db` with better-sqlite3, enables foreign keys, creates the categories/tasks/subtasks tables, and seeds the initial categories when the table is empty.

## Operational cautions

- Telegram is opt-in: notifications are attempted only when both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set. Creating a task and completing a task can send messages; do not set these variables unless notification side effects are intended.
- Starting either server can create or mutate the local SQLite database at `data/todo.db` (and seed categories on an empty database). The database file is ignored by Git via `data/*.db`.
- `PORT` is optional; the server defaults to port `3000`.
