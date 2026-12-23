# Setup and data

Part of [the spec](../spec.md). Running on Render is in [deployment.md](deployment.md).

## Requirements

- **R39** One-time setup is installing Node.js and uv, running `npm install`, setting up a Supabase project and putting its three settings in `.env`. An OpenRouter key for the Copilot can be added there too, at any time. After that, `npm run dev` starts everything on Mac, Linux and Windows.
- **R40** An empty database is filled with sample data when the app first starts. `npm run seed` resets a SQLite database to it, after saving a new dated backup of the current data, and refuses any other database. No backup is ever overwritten.
- **R41** `npm test` runs all tests without touching real data, Supabase or OpenRouter, whether or not `.env` has settings.

## The Supabase project

Set up once, in Supabase's dashboard:

1. Turn off "Allow new users to sign up". Leave anonymous sign-ins off.
2. Add each person under Authentication, with "Auto Confirm User" ticked.
3. Use asymmetric JWT signing keys. A project still on the shared secret has to switch.
4. Turn off the Data API, which Accountable doesn't use.

## Settings

| Setting                    | What it is                                                                                |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `DATABASE_URL`             | Where the data is: the project's session pooler connection string, or a SQLite file       |
| `SUPABASE_URL`             | The project's address                                                                     |
| `SUPABASE_PUBLISHABLE_KEY` | The key the browser signs in with                                                         |
| `OPENROUTER_API_KEY`       | Optional. The Copilot's key to OpenRouter. Without it everything else works ([copilot.md](copilot.md)) |
| `COPILOT_MODEL`            | Optional. The Copilot's model on OpenRouter. The default is `openrouter/free`             |

- They are read from `.env` at the repo root, which git ignores. `.env.example` lists the names. A value set in the shell, or in Render, wins over the file.
- The app needs the first three. None has a default, and it says which is missing. `seed` needs only `DATABASE_URL`.
- The Copilot's two are optional. A missing `OPENROUTER_API_KEY` neither stops the app nor warns at start-up: the Copilot's panel says it isn't set up when someone uses it. The key is read at start-up, so a new one needs a restart. Someone who runs the app puts it in `.env` beside the others, and `.env.example` lists the name. The key goes only to OpenRouter, never to the browser.
- `OPENROUTER_BASE_URL` is another optional setting, for the tests only, like `FRONTEND_DIST`. It says where OpenRouter is (`https://openrouter.ai/api/v1` without it), and the tests point it at a stand-in model ([testing.md](testing.md)).
- `FRONTEND_DIST` is another setting, optional and for the tests only. It names the folder holding the built app, and without it the app serves `frontend/dist`. A folder with no `index.html` means only the API is served ([deployment.md](deployment.md)).
- Paste the connection string as Supabase shows it. Take the session pooler's, not the direct connection's, which Render can't reach.
- A SQLite file is written `sqlite:///path/to/file.db`, with four slashes before a full path on Mac and Linux. Anything but that or a `postgresql://` string stops the app, with a message that doesn't repeat it, since it holds a password.

## Commands

| Command               | Does                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm install`         | Installs the frontend, then runs `uv sync`, so Python and its packages arrive in setup                 |
| `npm run dev`         | Starts both servers on the database in `DATABASE_URL`. Open `http://localhost:5173`                    |
| `npm run dev:test`    | Starts the app on a temporary SQLite database with a stand-in for Supabase. `http://localhost:5373`    |
| `npm run build`       | Builds the frontend                                                                                    |
| `npm start`           | Serves the built app and the API from FastAPI, as Render does. Open `http://localhost:8000`            |
| `npm run seed`        | Saves a dated backup of a SQLite database, then reloads the sample data                                |
| `npm test`            | Runs pytest, Vitest and Playwright, with at least 80% unit test coverage on each side                  |
| `npm run check`       | Runs the formatting, lint, complexity and type checks, gitleaks and `npm test`                         |
| `npm run check:quick` | The same without the Playwright tests                                                                  |
| `npm run format`      | Fixes the formatting of the frontend and the backend                                                   |

- `seed` rebuilds and refills the tables without deleting the file. It picks up changes to the tables, and works while the app is running, including on Windows.
- When `DATABASE_URL` isn't a SQLite file, `seed` changes nothing and says why.
- A backup sits beside the database, named with the date and time, such as `accountable.backup-2026-12-08-173512.db`. If that name is taken, a number is added. Old backups stay until deleted by hand.
- With no database yet, `seed` creates one and makes no backup.
- `dev:test` also starts a stand-in model, so the Copilot answers a few made-up questions with no key ([testing.md](testing.md)).
- `dev:test` signs in a made-up account, whose details it prints. It is how ui-check looks at the app.
- Scripts avoid shell-specific syntax.
- `docs/STATUS.md` explains how to run the app and how to restore a backup.

## Starting up

When the app starts, it:

1. Stops if a setting is missing, or if the Supabase project lets anyone sign up ([sign-in.md](sign-in.md)).
2. Brings the tables up to date with the migrations.
3. Adds the sample data, if it has just created the tables.

Steps 2 and 3 are one transaction, run by one copy of the app at a time. If the database can't be reached or either step fails, the database is left as it was and the app stops with the error.

- A database newer than the app, where a later migration has run, is left alone and the app starts.
- A SQLite database from before sign-in isn't upgraded: the app says so and stops. `npm run seed` rebuilds it, after backing it up.

## Sample data

Written out by hand for a consulting and agency business, with invented companies, `.example` email addresses and 555 phone numbers. Dates are set relative to the day it is loaded, by the server's date, so it looks current.

- 12 organizations across several industries, and about 35 contacts at all three statuses.
- About 45 deals from $5,000 to $100,000: 16 won (at least one in each of the last 12 months), 7 lost from various stages, 22 open across the four stages, 4 of them late and the rest closing over the coming months.
- About 80 activities, including stage entries that agree with each deal. Follow-ups: 3 overdue, 2 due today, 6 upcoming.
- A few records with nothing linked, so deleting can be tried.

- Sample data is added only when the app creates the tables, so an emptied database stays empty.

## Known limitations

- **Real data is fragile.** There is no export, Supabase's free plan keeps no backups, and `npm run seed` won't touch that data. A record deleted by mistake is gone.
- **Working on the app touches real data.** `npm run dev` shows and changes the team's data, and starting it runs any new migration on their database, merged or not. A second Supabase project for development avoids both.
