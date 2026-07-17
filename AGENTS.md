# Agent Guide

## Setup & Run

- `npm ci` installs dependencies. `better-sqlite3` is a native module; install may compile it.
- `npm run dev` runs `node --watch src/server.js` (auto-restart).
- `npm start` runs `node src/server.js`.
- No test, lint, typecheck, or format scripts are configured.

## Runtime Requirements

- Requires a Node.js runtime that supports `node --watch` and global `fetch`.

## Architecture

- `src/server.js`: CommonJS Express app. Serves `public/` statically and mounts `/api/tasks` and `/api/categories`.
- `public/app.js`: Vanilla JS frontend. Calls the API directly, so backend route and frontend contracts are tightly coupled. Change both together.
- `src/db.js`: Synchronous `better-sqlite3` database. Imported by the route modules.

## Data Lifecycle

- Importing `src/db.js` (or starting the server) creates `data/todo.db` if it does not exist.
- `data/todo.db` is ignored by git (see `.gitignore`).
- Schema is initialized automatically with `CREATE TABLE IF NOT EXISTS ...` and default categories are seeded when the table is empty.
- To reset state: stop the server, delete `data/todo.db`, and restart.

## Environment Variables

- `dotenv` loads `.env` automatically.
- `PORT`: optional, defaults to `3000`.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`: optional.
  - If either is missing, Telegram notifications are silently skipped.
  - If the Telegram API call fails, a warning is logged but the HTTP request still succeeds.
