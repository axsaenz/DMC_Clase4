# AGENTS.md

## Commands
- `npm start`   — run production server (port 3000 or `$PORT`)
- `npm run dev` — run with Node.js `--watch` for hot reload

## Architecture
- **Backend**: Express server (`src/server.js`) with SQLite via `better-sqlite3`
- **Frontend**: Vanilla JS SPA in `public/` — no framework, no build step, no transpilation
- **Database**: SQLite at `data/todo.db`, auto-created on first run

## Important quirks
- **`better-sqlite3` is synchronous** — all DB calls block the event loop, never use `await`
- **`better-sqlite3` is a native addon** — requires `node-gyp`, Python, and a C++ compiler to install
- **No migration system** — schema changes need manual SQL or deleting `data/todo.db`
- **No test/lint/typecheck infrastructure** — none configured

## Environment
- `.env` file at project root (gitignored) loaded by `dotenv`
- `PORT` (default `3000`), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (optional)
- Telegram notifications are non-blocking; failures are silently logged

## API
- REST API under `/api/tasks` and `/api/categories`
- 9 endpoints total — see `src/routes/` for implementations
- No DELETE endpoint for categories
- UI is entirely in Spanish
