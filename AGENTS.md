# AGENTS.md — dmc-ex-1-todo

## Install / run

```bash
npm install
npm start          # node src/server.js
npm run dev        # node --watch src/server.js
```

- `package.json` has no `lint`, `test`, `typecheck`, `build`, or `codegen` scripts.
- No root repository config for linting, testing, typechecking, building, or code generation was found by inventory.
- `npm run dev` depends on `node --watch` support; Telegram notifications depend on global `fetch`.

## Entrypoint and boundaries

- **Entrypoint:** CommonJS Express app at `src/server.js` (`"main": "src/server.js"`).
- **Static frontend:** `public/` is served at `/`; `index.html` loads `app.js` and expects `/api/tasks` and `/api/categories`.
- **API routes:**
  - `GET/POST /api/categories`
  - `GET/POST /api/tasks`, `PUT/DELETE /api/tasks/:id`
  - `POST /api/tasks/:id/subtasks`, `PUT/DELETE /api/tasks/:id/subtasks/:subtaskId`

## SQLite persistence

- Database file is `data/todo.db`, created automatically if `data/` does not exist.
- Schema is initialized at module load in `src/db.js` with `PRAGMA foreign_keys = ON`.
- Empty `categories` is auto-seeded with `Personal`, `Trabajo`, `Estudio`.
- `tasks` references `categories` with `ON DELETE SET NULL`; `subtasks` references `tasks` with `ON DELETE CASCADE`.

## Environment and secrets

- `PORT` defaults to `3000` if unset.
- Optional Telegram variables: `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`. If either is missing, notifications are silently skipped. If the Telegram API call fails, the app logs a warning and continues.
- `.env` is ignored by `.gitignore`; create one locally if you need `PORT` or Telegram credentials.
- Ignored local state: `node_modules/`, `data/*.db`, `.env`, `*.log`.
