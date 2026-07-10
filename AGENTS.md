# AGENTS.md

## Commands

- **Start:** `npm start` (runs `node src/server.js`)
- **Dev (auto-reload):** `npm run dev` (uses `node --watch`, requires Node 18.11+)
- No test, lint, typecheck, or build scripts exist — do not attempt to run them.

## Architecture

- **Stack:** Express 4 + better-sqlite3 + vanilla HTML/JS/CSS frontend
- **Entry point:** `src/server.js`
- **API routes:** `/api/tasks` (`src/routes/tasks.js`), `/api/categories` (`src/routes/categories.js`)
- **Frontend:** Static files in `public/` — no build step, no bundler, no framework
- **DB:** `data/todo.db` (auto-created on first run, gitignored). Schema and seed data are inline in `src/db.js` — no migration system.

## Key gotchas

- **better-sqlite3 is synchronous.** All `db.prepare().run/get/all()` calls are sync — do not `await` them or wrap in async patterns.
- **Telegram notifications are optional.** `src/services/telegram.js` silently skips if `TELEGRAM_BOT_TOKEN` or `TELEGRAM_CHAT_ID` env vars are missing.
- **Env vars** loaded via `dotenv` from `.env` (gitignored). No `.env.example` exists. Required: `PORT` (optional, defaults 3000), `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`.
- **DB resets:** Delete `data/todo.db` to reset. Categories are re-seeded (Personal, Trabajo, Estudio) when the table is empty.
