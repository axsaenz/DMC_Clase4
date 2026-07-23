# Agent Notes for `dmc-ex-1-todo`

This is a tiny CommonJS Express app backed by SQLite (better-sqlite3) and a plain HTML/JS/CSS frontend.

## Run the app

```bash
npm install
npm run dev      # node --watch src/server.js
npm start        # node src/server.js
```

There are no test, lint, formatter, typecheck, or build scripts and no matching config files in this repo. Do not invent or run `npm test`, `npm run build`, `npm run lint`, etc.

## Wiring

- `src/server.js` is the entrypoint. It loads `.env` via `dotenv`, mounts the `public/` directory as static files, and mounts the API routers.
- `src/routes/tasks.js` owns `/api/tasks` and its `/api/tasks/:id/subtasks` sub-resource.
- `src/routes/categories.js` owns `/api/categories` (GET/POST only).
- `src/db.js` is CommonJS. Merely requiring it creates the `data/` directory if missing, opens `data/todo.db`, runs the schema, and seeds default categories if the `categories` table is empty. Both routers require it, so schema + seeding happen as a side effect of the first module that loads it.

## Operational gotchas

- First startup creates `data/todo.db`. `data/*.db`, `.env`, and `*.log` are ignored by `.gitignore`.
- `PORT` is read from `.env`/environment and defaults to `3000`.
- Telegram notifications are optional. They are sent only when **both** `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set, and only for task creation and for the transition from not-completed to completed on task update. Failures are warning-only (`console.warn`) and do not fail the HTTP request.
- `notifyTelegram` is `await`ed in the two task routes above so it runs before the response; other routes do not use it.

## Contracts that are easy to miss

- **Field names are snake_case** everywhere: the HTML form uses `id="category_id"`, `id="due_date"`, etc., and the API accepts and returns `category_id`, `due_date`, `subtasks_total`, `subtasks_done`, `created_at`, etc.
- **SQLite booleans are 0/1**. The task update route explicitly converts `completed` to `1`/`0` (`completed ? 1 : 0`).
- **Task reads include category aliases** (`category_name`, `category_color`), **subtask counts** (`subtasks_total`, `subtasks_done`), and **nested subtasks** (`task.subtasks`). The list endpoint builds the nested list in memory; `getTaskWithSubtasks` is used for single-task reads.
- **Foreign key behavior:** deleting a task cascades to its subtasks (`task_id ... ON DELETE CASCADE`); deleting a category sets its tasks' `category_id` to `NULL` (`ON DELETE SET NULL`).
- **Default Spanish seed categories** (`Personal`, `Trabajo`, `Estudio`) are inserted only when the `categories` table is empty at the moment `src/db.js` loads.
- The categories router returns a 409 with `{ error: 'category already exists' }` for duplicate `name` because the column is `UNIQUE`.

## Manual verification path

Only run the server and exercise it if you are okay with mutating the ignored `data/todo.db`:

1. `npm install` (no further setup needed).
2. `npm start`.
3. Open `http://localhost:3000` in a browser and use the UI to add tasks/subtasks, toggle completion, and select an existing category. The UI does not create categories; create categories via `POST /api/categories` (curl or another API client).
4. Or use curl against `GET /api/tasks`, `GET /api/categories`, `POST /api/tasks`, `PUT /api/tasks/:id`, etc.

This repo has no automated verification. Any manual check will create or change `data/todo.db` and may add `.env` if you create one, neither of which should be committed.
