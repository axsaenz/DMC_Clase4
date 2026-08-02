# Repository guidance

## Commands

- Run commands from the repository root.
- Install locked dependencies with `npm ci`.
- Start with `npm run start` (`node src/server.js`); develop with `npm run dev` (`node --watch src/server.js`).
- For focused, syntax-only JavaScript checks, use `node --check src/server.js` or `node --check public/app.js` (and the equivalent command for a changed `.js` file). This is not a test suite.
- `package.json` defines only `start` and `dev`. There are no test, lint, typecheck, build, codegen, or migration scripts; do not invent commands or claim that nonexistent package scripts ran.

## Wiring

- The app is CommonJS (`require`/`module.exports`) with no build step. `src/server.js` is the entrypoint: Express serves `public/`, parses JSON, and mounts `/api/tasks` and `/api/categories`.
- `public/index.html` loads `public/app.js`; the browser client calls those API paths. Preserve that relationship when changing either side.

## Environment and data

- `src/server.js` loads the root `.env` when commands run from the repository root. `PORT` defaults to `3000`.
- Telegram is optional: set both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` to enable notifications. If either is missing, notification calls are skipped; request failures are warned rather than raised to the caller.
- Node is not pinned in the manifest. Use a runtime that supports `node --watch` and the global `fetch` used by this app.
- Importing `src/db.js` or either route can initialize the real local database: it creates `data/todo.db`, creates missing tables, and seeds categories when none exist. `data/*.db` is ignored by Git; do not reset or delete it casually.

## Copy

- Preserve the existing Spanish convention for user-facing browser copy (`public/index.html` uses `lang="es"`).
