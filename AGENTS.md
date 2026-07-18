# Agent guidance for dmc-ex-1-todo

This repo is a Node.js/Express to-do app with a vanilla-JS frontend and SQLite persistence.

## Install and run

- Install dependencies: `npm install`
- Production start: `npm start` (runs `node src/server.js`)
- Watch mode: `npm run dev` (runs `node --watch src/server.js`)

Do not run `npm test`, `npm run lint`, or `npm run typecheck`; none are defined in `package.json`.

## Architecture boundaries

- Backend entry: `src/server.js`
- Static frontend: `public/index.html` + `public/app.js` (vanilla JS, no framework)
- API routes mounted at:
  - `/api/tasks` → `src/routes/tasks.js`
  - `/api/categories` → `src/routes/categories.js`
- Server listens on `process.env.PORT` or defaults to `3000`.

## Database

- `src/db.js` uses `better-sqlite3` and creates `data/todo.db` on first run.
- Schema creates `categories`, `tasks`, and `subtasks` tables with foreign keys enabled.
- If `categories` is empty, it seeds Personal, Trabajo, and Estudio.
- `data/*.db` is gitignored; the DB file is local state, not a source file.

## Environment variables

- `PORT` (optional): overrides the default port `3000`.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (optional): if both are set, task creation/completion notifications are sent via Telegram; otherwise notifications are silently skipped.
