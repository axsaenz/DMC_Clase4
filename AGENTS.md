# Agent notes

## Setup

- Install: `npm install`
- Run: `npm start` (production) or `npm run dev` (`node --watch src/server.js`)
- Server URL: `http://localhost:3000` (default when `PORT` is unset)
- No test, lint, format, typecheck, build, codegen, or CI commands exist

## Architecture

- CommonJS Express app in `src/server.js`
- Static files from `public/`
- Routes: `/api/tasks` (`src/routes/tasks.js`), `/api/categories` (`src/routes/categories.js`)
- SQLite via `better-sqlite3` in `src/db.js`

## Database

- File: `data/todo.db` (runtime-created; ignored in `.gitignore`)
- Initialized on import of `src/db.js`, including schema and seed
- `foreign_keys = ON`
- Schema: `categories`, `tasks`, `subtasks` with `ON DELETE` rules
- Categories are seeded only when empty; deleting the DB file causes a fresh seed
- Use prepared statements; the schema itself is the source of truth

## Telegram

- Service: `src/services/telegram.js`
- Optional: if `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are not both set, `notifyTelegram` is a silent no-op
- Notifications are `await`ed on task creation and on marking a task complete

## Frontend

- Vanilla JS in `public/app.js`, no build step
- UI is Spanish; preserve labels and empty-state copy
- All rendered user text runs through `escapeHtml`
- Interaction uses delegated `data-action` / `data-role` / `data-id` attributes; keep these hooks when modifying rendered controls

## Subtask ordering gotcha

- New subtasks are assigned `position = COUNT(*)` for the task
- Subtasks are read with `ORDER BY position ASC, id ASC`
- Reordering requires updating `position` values; do not rely on `id` alone
