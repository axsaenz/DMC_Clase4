# Repository Guide

## Commands

- Install exactly from the lockfile with `npm ci`.
- Run the app with `npm run dev` (Node watch mode) or `npm start`; it serves both the UI and API on `PORT` or `3000`.
- Use Node 18.11+ because the dev script uses `node --watch` and Telegram delivery uses the built-in `fetch`.
- There are no configured test, lint, format, typecheck, or build scripts. Verify backend changes against the running API and frontend changes in the browser; do not invent an `npm test` step.

## Runtime Shape

- `src/server.js` is the only server entrypoint. It loads `.env`, serves `public/` directly, and mounts `/api/tasks` and `/api/categories`; there is no frontend build or bundler.
- Requiring `src/db.js` creates `data/todo.db`, creates missing tables, enables foreign keys, and seeds three categories when the category table is empty. The database is local state and is gitignored.
- Schema setup only uses `CREATE TABLE IF NOT EXISTS`; changing those statements does not migrate an existing `data/todo.db`. Account for existing databases explicitly when changing schema.
- `src/routes/tasks.js` owns tasks and nested subtask endpoints; `src/routes/categories.js` only lists and creates categories. SQLite calls are synchronous through `better-sqlite3`.
- Task and subtask `completed` values are SQLite integers (`0`/`1`) in API responses, while request handlers accept truthy/falsy values and normalize them before writes.

## Integrations

- Telegram is optional. Set both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `.env` to enable notifications for task creation and each incomplete-to-complete transition.
- Notification calls are awaited, but missing credentials are a no-op and delivery failures only log warnings; task requests still succeed.
