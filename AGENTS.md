# AGENTS.md

## Stack
- Node.js + Express, `better-sqlite3` (native), vanilla JS frontend in `public/`.
- No build step, no TypeScript, no test framework, no linter/formatter configured.
- CommonJS (`require`).

## Commands
- `npm install` — install deps. `better-sqlite3` is a native module; on Windows it needs a working C++ toolchain (VS Build Tools) if a prebuilt binary is unavailable.
- `npm start` — run server once (`node src/server.js`).
- `npm run dev` — `node --watch src/server.js` for auto-reload.
- No `test` / `lint` / `typecheck` scripts exist. Don't invent them without being asked.

## Entry points
- Backend: `src/server.js` — mounts `/api/tasks` and `/api/categories` routers, serves `public/` statically, reads `.env` via `dotenv` at the top.
- Routes: `src/routes/tasks.js` (tasks + nested subtasks CRUD), `src/routes/categories.js` (list + create).
- DB: `src/db.js` — opens `data/todo.db`, runs `CREATE TABLE IF NOT EXISTS` and seeds three default categories (`Personal`, `Trabajo`, `Estudio`) on first load if the `categories` table is empty.
- Frontend: `public/index.html` + `public/app.js` (single file, event delegation via `data-action` / `data-id`).

## Database quirks
- `data/` is auto-created on first require; the `.db` file is gitignored (`data/*.db`). Don't commit it.
- Schema is applied implicitly at startup — there are no migration files. To "reset" the app, delete `data/todo.db`.
- `foreign_keys = ON` is set per connection. Cascade: deleting a task deletes its subtasks; deleting a category nulls out `tasks.category_id`.
- `categories.name` is `UNIQUE` — duplicate insert returns 409 (`src/routes/categories.js:22`).
- Default seed only runs when `categories` is empty. Editing seed rows after first run has no effect unless the DB is wiped.

## Environment variables
- Loaded from `.env` at repo root (via `dotenv` in `server.js`). `gitignore`d.
- `PORT` — optional, defaults to `3000`.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — both optional. Telegram notifications are silently skipped if either is missing (`src/services/telegram.js:5`). No `.env.example` exists; create one if documenting setup.
- Telegram is called on task create and on task completion transition (`src/routes/tasks.js:50`, `:80`). Errors are logged as warnings, not thrown.

## API shape (for the agent's reference)
- `GET /api/tasks` returns tasks with `subtasks_total`, `subtasks_done`, `category_name`, `category_color`, and an inline `subtasks` array, ordered: incomplete first, then by due date asc, newest id last.
- `PUT /api/tasks/:id` does a full update — any field you omit falls back to the existing value. Send `completed: true` to mark done.
- Subtasks: `POST/PUT/DELETE /api/tasks/:id/subtasks[/:subtaskId]`. `position` is auto-assigned as append-count.

## Conventions specific to this repo
- Keep the frontend dependency-free (no bundler, no npm frontend deps). UI state lives in `public/app.js`.
- All user-supplied strings in the UI go through `escapeHtml` in `public/app.js:108` — keep that pattern when adding fields.
- The submit button has a loading state (`is-loading` class + spinner in `styles.css`) — match this pattern for new async forms.
- No tests, CI, or hooks. Don't add a test runner "for safety" without being asked.

## Gotchas
- `better-sqlite3` is synchronous — don't wrap route handlers in `async` for DB work, only for I/O like Telegram.
- The DB module is a singleton (`module.exports = db`) required by every route; never instantiate a second connection.
- `completed` is stored as `0`/`1` integers, not booleans. The API returns it as a number — the frontend treats it as truthy.
