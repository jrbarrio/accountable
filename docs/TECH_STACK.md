This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL, and fills a new database with the sample data. Tables change only through Alembic migrations. The one exception to the raw SQL rule is in those migrations: they turn row level security on for each table with an `ALTER TABLE … ENABLE ROW LEVEL SECURITY` statement, which Core has no construct for.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in and the database. The app is deployed to Render as one web service, described in `render.yaml`: FastAPI serves the built frontend and the API.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together, on the database in `DATABASE_URL`
- `npm run dev:test` does the same on a temporary SQLite database, with a stand-in for Supabase
- `npm run build` builds the frontend, and `npm start` serves it and the API from FastAPI, as Render does
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets a SQLite database to the sample data, and refuses any other
- `npm run check` runs every code check and the tests, `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting

The checks are Prettier and ESLint for the frontend (with the recommended TypeScript, React Hooks and accessibility rules), `ruff` for the backend, `tsc` and `ty` for types, a complexity limit of 15 per function, and gitleaks for secrets. gitleaks is installed on its own, not by `npm install`. Unit tests need at least 80% coverage.

lefthook runs the formatting, lint, type and secret checks before each commit, and `npm install` sets it up. Claude Code's own hooks are in `.claude/`.

GitHub Actions runs `npm run check:quick` on every push, from `.github/workflows/ci.yml`. CI leaves out the end-to-end tests, so they run only on your computer, in `npm run check` or `npm test`.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They build the app, serve it from FastAPI as Render does and start a stand-in for Supabase themselves, so `npm test` needs nothing else running.

The tests use settings and a database of their own, so running them never changes your data or touches Supabase.
