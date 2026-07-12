# AGENTS.md

## Quick start

```bash
npm install
npm run dev        # starts with --watch auto-reload
npm start          # production mode
```

No tests, lint, or typecheck configured.

## Architecture

- **Stack**: Express + better-sqlite3 + vanilla JS frontend
- **Entry**: `src/server.js` → serves `public/` and mounts API routes
- **Database**: `data/todo.db` auto-created on first run; `data/` dir created automatically
- **Schema**: auto-migrated via `CREATE TABLE IF NOT EXISTS` in `src/db.js`; categories seeded on empty DB

## API endpoints

| Method | Path | Notes |
|--------|------|-------|
| GET/POST | `/api/tasks` | List all / create task |
| PUT/DELETE | `/api/tasks/:id` | Update / delete task |
| POST | `/api/tasks/:id/subtasks` | Add subtask |
| PUT/DELETE | `/api/tasks/:id/subtasks/:subtaskId` | Update / delete subtask |
| GET/POST | `/api/categories` | List / create category |

## Environment

- `PORT` — server port (default 3000)
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` — optional; notifications silently skipped if unset

## Conventions

- All DB operations are synchronous (better-sqlite3 sync API)
- Telegram notifications fire on task create and task completion only
- `completed` stored as INTEGER 0/1 in SQLite, coerced in PUT routes
- Frontend uses vanilla JS with event delegation on `#task-list`
- UI text is Spanish (e.g. "Sin categoría", "pendientes", "completadas")
