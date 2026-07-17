# AGENTS.md — DMC Ex 1 Todo

Small private Node.js/Express to-do app with synchronous SQLite storage and optional Telegram notifications.

## Run

- `npm ci` — lockfile-aware install (better-sqlite3 installs a native module; unsupported platforms may require build tools).
- `npm start` — normal run (`node src/server.js`).
- `npm run dev` — watch mode (`node --watch src/server.js`).
- Default URL: `http://localhost:3000` (PORT env overrides).

## Architecture

- CommonJS entry: `src/server.js`.
- SQLite singleton: `src/db.js` opens/creates `data/todo.db`, runs `CREATE TABLE IF NOT EXISTS`, enables foreign keys, and seeds `Personal`, `Trabajo`, `Estudio` only when `categories` is empty. No migration framework.
- Routes: `src/routes/tasks.js` and `src/routes/categories.js` mounted at `/api/tasks` and `/api/categories`.
- Optional Telegram: `src/services/telegram.js` reads `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`; app runs fine without them.
- Static frontend: vanilla HTML/CSS/JS in `public/` served by Express; no build step. Edit files and refresh the browser.

## Env / Data

- `.env` is optional and gitignored. Useful vars: `PORT`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
- `data/todo.db` is auto-created and gitignored (`data/*.db`).
- Node 18+ is effectively required because `src/services/telegram.js` uses global `fetch` (no version pinned in `package.json`).

## Tooling

No test, lint, formatter, typecheck, build, codegen, or CI commands are configured. The only scripts are `start` and `dev`.

## Frontend context

The UI is Spanish (`lang="es"`, labels like "pendientes", "Agregar", etc.). Keep new UI text in Spanish unless the user explicitly asks otherwise.
