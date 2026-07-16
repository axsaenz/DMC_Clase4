# Agent Instructions

## Project

- This is a single-package Node.js CommonJS app; the server entrypoint is `src/server.js` and there is no build step.
- The Express server serves `public/` and mounts the JSON APIs at `/api/tasks` and `/api/categories`.
- The runtime must provide global `fetch` for Telegram notifications (use Node 18+).

## Commands

- Install the locked dependencies with `npm ci`.
- Run normally with `npm start`; use `npm run dev` for Node's watch mode.
- The default URL is `http://localhost:3000`; set `PORT` to change it.
- There are currently no test, lint, typecheck, or formatter scripts. For a focused syntax check, run `node --check` on the changed JavaScript files, then exercise the app through the server if behavior changed.

## Data And Environment

- `src/db.js` creates `data/todo.db`, initializes the SQLite schema, and seeds the default categories on an empty database. The database is local generated state and is ignored by Git; deleting it resets local data.
- Copy environment values into `.env` when needed. Telegram notifications are optional and require both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`; without them, the app skips notifications.
- Preserve the existing CommonJS modules and semicolon-based style when editing server code; frontend assets are plain files under `public/` with no bundler.
