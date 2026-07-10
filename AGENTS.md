# AGENTS.md

Tiny Express + vanilla-JS to-do app. SQLite via `better-sqlite3`.

## Entry points

- Server: `src/server.js` (`main` in `package.json`)
- Frontend: static files in `public/` (loaded from `/`)
- DB module: `src/db.js` auto-creates `data/todo.db` and seeds default categories

## Commands

```bash
npm install
npm run dev      # node --watch src/server.js
npm start        # node src/server.js
```

No tests, linter, typecheck, formatter, or CI are configured.

## Environment

Optional `.env` values (app starts fine without them):

```env
TELEGRAM_BOT_TOKEN=<token>
TELEGRAM_CHAT_ID=<chat_id>
```

Used in `src/services/telegram.js` to notify on task creation/completion.

## Data

- SQLite file is created automatically at `data/todo.db`.
- `data/` and `.env` are gitignored.
- Schema and seed categories run on every startup (`CREATE TABLE IF NOT EXISTS` + seed check).

## Notes

- Uses Node's built-in `fetch` (Node 18+).
- Foreign keys are enabled via `db.pragma('foreign_keys = ON')`.
