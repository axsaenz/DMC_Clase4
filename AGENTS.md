# Repository guide

## Commands

```sh
npm install
npm start       # node src/server.js
npm run dev     # node --watch src/server.js
```

`package.json` defines no `test`, `lint`, `typecheck`, formatter, `build`, or
codegen scripts.

## Runtime map

- `src/server.js` is the CommonJS Express entrypoint. It serves the browser
  code in `public/` and mounts `/api/tasks` and `/api/categories`.
- Importing `src/db.js` opens the SQLite database at `data/todo.db`, creates
  the schema, and seeds the default categories when needed. The database file
  persists runtime data; deleting it resets local data. `data/*.db` is ignored.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` are optional. With both set,
  task creation and an incomplete-to-completed update await a best-effort
  Telegram notification; missing settings or notification failures do not
  fail the request.
