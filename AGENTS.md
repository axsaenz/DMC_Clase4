# Repository guide

## Commands

- Install dependencies with `npm install`.
- Run the app with `npm start` (`node src/server.js`).
- Run the watch-mode development server with `npm run dev` (`node --watch src/server.js`).
- `package.json` has no configured test, lint, or typecheck scripts; do not assume those commands exist.

## Runtime wiring

- `src/server.js` loads `.env`, parses JSON bodies, serves `public/` as static files, and mounts `/api/tasks` and `/api/categories`. `PORT` is optional and defaults to `3000`.
- The browser UI in `public/app.js` calls `/api/tasks` and `/api/categories` with JSON. Keep those paths and the task/category response shapes aligned with the route handlers; task responses include nested `subtasks` and category display fields.
- Task routes cover task CRUD plus nested subtask create/update/delete. Category routes support listing and creation; category names are unique and duplicate creation returns `409`.

## SQLite data lifecycle

- Startup creates `data/` when missing and opens the persistent `data/todo.db` database. SQLite foreign keys are enabled.
- Startup creates `categories`, `tasks`, and `subtasks` only when each table is missing, then seeds the three default categories only when `categories` is empty. Existing tables/data are not migrated or reseeded by this code.
- `data/*.db` is ignored by Git. Treat `data/todo.db` as local state; do not reset or delete it casually.

## Telegram integration

- Telegram notifications are optional: set both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (via the dotenv-loaded environment) to enable them. If either is absent, notification calls are no-ops.
- Task creation and transition to completed call Telegram; request failures are logged as warnings and do not throw from the notification helper.
