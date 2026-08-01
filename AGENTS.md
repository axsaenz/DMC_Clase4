# Repository Notes

- **Setup/run:** `npm ci` installs the locked dependencies. `npm run dev` starts `node --watch src/server.js` (watch mode); `npm start` runs `node src/server.js` normally.
- Use **Node 18+**: the server uses built-in `fetch` and `node --watch`. `PORT` defaults to `3000`.
- `package.json` defines no `test`, `lint`, `typecheck`, `build`, or `codegen` scripts. Do not claim those validations ran or invent npm script names.
- `src/server.js` is the only server entrypoint. Express serves `public/` directly and mounts JSON routes at `/api/tasks` and `/api/categories`; `public/app.js` is vanilla browser code coupled to those endpoints.
- Importing `src/db.js` creates `data/todo.db` and its schema, and seeds categories only when the categories table is empty. The database persists locally and is gitignored, so manual runs can mutate local state.
- Database initialization enables foreign keys: deleting a task cascades to its subtasks, while deleting a category sets related `category_id` values to `NULL`.
- Telegram is optional: notifications run only when both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are set. Task creation and the first transition to completed await the best-effort notification; `.env` is gitignored.
- UI copy is Spanish; preserve that user-facing language in `public/`.
