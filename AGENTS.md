# Repository Instructions

## Project Layout

- This is one npm package with no build step: the CommonJS Express server is in `src/`, and the vanilla browser client is in `public/`.
- `src/server.js` is the entrypoint. It serves `public/` and mounts `/api/tasks` and `/api/categories`.
- `src/db.js` creates `data/todo.db`, enables SQLite foreign keys, creates the tables, and seeds the initial categories on startup. There is no migration tooling; schema changes must be handled deliberately.
- Task and subtask behavior belongs in `src/routes/tasks.js`; category behavior belongs in `src/routes/categories.js`. Telegram notifications are isolated in `src/services/telegram.js`.

## Commands

- Install the locked dependencies with `npm ci`.
- Run the server with `npm start` (`node src/server.js`) or use `npm run dev` for Node watch mode.
- The default URL is `http://localhost:3000`; `PORT` overrides the port.
- `npm run` exposes only `start` and `dev`; no test, lint, typecheck, or formatter commands are configured.

## Runtime State

- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are optional. Notifications are skipped unless both are set; the service uses the runtime's global `fetch` when enabled.
- Local SQLite state is ignored by git (`data/*.db`). Delete `data/todo.db` to reset the local database and allow startup seeding to run again.
- `.env` is ignored and loaded by `src/server.js` through `dotenv`; do not commit credentials.

## Verification

- Since there are no automated checks, manually smoke-test changed behavior by starting the server, loading the web UI, and exercising the relevant `/api/tasks` or `/api/categories` flow. Confirm the server log and browser requests before considering a change verified.
