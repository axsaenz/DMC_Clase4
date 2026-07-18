# Agent ramp-up: dmc-ex-1-todo

## What this is
Small CommonJS Node/Express todo app with SQLite persistence and optional Telegram notifications. Spanish vanilla frontend.

## Run
- Node 18+ is required (`npm run dev` uses `node --watch`; runtime uses global `fetch`).
- `npm install` — `better-sqlite3` has a native compile step.
- `npm start` — runs `node src/server.js`.
- `npm run dev` — runs `node --watch src/server.js`.
- `package.json` has **no** test/lint/format/typecheck scripts.

## Architecture
- `src/server.js` — entrypoint: `dotenv.config()` before routers; `express.json()` + static `public/`; `PORT || 3000`.
- `src/db.js` — importing creates `data/` and `data/todo.db`; enables `foreign_keys = ON`; runs `CREATE TABLE IF NOT EXISTS` for `categories`, `tasks`, `subtasks`; seeds Personal/Trabajo/Estudio only when `categories` is empty.
- `src/routes/tasks.js` — CRUD for tasks + subtasks; Telegram notify on create and on `completed: 0 -> 1`.
- `src/routes/categories.js` — list and create categories; duplicate names return `409`.
- `src/services/telegram.js` — loads `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` at module load; no-ops if either is absent; uses global `fetch`.
- `public/` — unbundled static SPA (Spanish UI). It reads categories via the API but does not create them.

## Environment
- `PORT` defaults to `3000`.
- Telegram notifications are optional and require **both** `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
- `data/todo.db` is generated at startup and is ignored by `gitignore`.
- Smoke tests or manual runs will create/mutate the same ignored `data/todo.db`.

## SQLite migration caveat
`CREATE TABLE IF NOT EXISTS` only runs when the table is missing. Changing a column definition in `src/db.js` does **not** alter an existing `data/todo.db`; schema changes need an explicit migration or a deliberate local DB reset (delete `data/todo.db`, which loses local data; the app will recreate and re-seed it).
