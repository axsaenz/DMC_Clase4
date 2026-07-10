# AGENTS.md

Compact guidance for AI agents working in this repo. Claim only what you can verify against the code.

## Stack

- CommonJS Express app (no ESM, no TypeScript, no build step).
- `better-sqlite3` (native module — requires a working build toolchain on `npm install`).
- Static frontend served from `public/` by Express; API under `/api/tasks` and `/api/categories`.
- Entry point: `src/server.js`.

## Commands

- `npm install` — installs deps; `better-sqlite3` is a native addon.
- `npm start` — `node src/server.js`.
- `npm run dev` — `node --watch src/server.js` (restarts on file changes).

There is **no test suite, no linter, no typecheck, and no CI**. Do not invent such commands.

## Database

- SQLite file is auto-created at `data/todo.db` on first run (path relative to repo root). `data/` and `*.db` are gitignored.
- Schema is defined inline in `src/db.js` via `CREATE TABLE IF NOT EXISTS`. There is **no migration tool** — schema changes require editing `db.js`, and existing columns/tables are NOT altered (the `IF NOT EXISTS` guard skips changes to existing tables).
- `db.pragma('foreign_keys = ON')` is enabled; subtasks cascade-delete with their task.
- Categories are seeded once (Personal / Trabajo / Estudio) when the table is empty.

## Environment

- `.env` (gitignored) loaded by `dotenv` in `src/server.js`. Vars:
  - `PORT` (default `3000`)
  - `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` — both **optional**. If either is absent, `notifyTelegram` silently returns; app still runs.
- Telegram notifications are sent only on **task creation** and on **task completion transition** (existing incomplete → completed). Edits and deletes do not notify.

## Conventions

- DB access is direct `better-sqlite3` prepared statements inside route handlers (no ORM, no repository layer). Keep that pattern.
- `completed` is stored as integer `0`/`1`; routes coerce booleans with `completed ? 1 : 0`.
- Route files live in `src/routes/`, shared DB singleton exported from `src/db.js`, services in `src/services/`.