# Repository guide

## Commands

- `npm install` — install the locked dependencies.
- `npm start` — run `node src/server.js`.
- `npm run dev` — run the server with `node --watch src/server.js`.
- `package.json` defines only `start` and `dev`; there are no configured lint, test, typecheck, formatter, build, or codegen scripts.

## Architecture

- `src/server.js` is the CommonJS Express entrypoint. It loads `.env`, serves `public/`, parses JSON, and mounts `/api/tasks` and `/api/categories`.
- `public/index.html` and `public/app.js` are the same-origin frontend; the browser calls `/api/tasks` and `/api/categories`.
- Importing `src/db.js` creates `data/todo.db`, creates the SQLite tables, and seeds `Personal`, `Trabajo`, and `Estudio` only when `categories` is empty.
- `src/services/telegram.js` is optional: task creation/completion notifications are skipped without `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`; configured notifications use Node's built-in global `fetch`.

## Operational notes

- `PORT` defaults to `3000`; set it through the environment (for example, `.env`).
- `.env` and `data/*.db` are ignored by Git. Do not expect database contents to be tracked.
- No project Node version is pinned. The lockfile is npm lockfile version 3.
