# Setup and data

Part of [the spec](../spec.md).

## Requirements

- **R39** One-time setup is installing Node.js and uv, then `npm install`. After that, `npm run dev` starts everything on Mac, Linux and Windows.
- **R40** A new database is filled with sample data. `npm run seed` resets to it, after saving a new dated backup of the current data. No backup is ever overwritten.
- **R41** `npm test` runs all tests without touching real data.

## Commands

| Command         | Does                                                                                   |
| --------------- | -------------------------------------------------------------------------------------- |
| `npm install`   | Installs the frontend, then runs `uv sync`, so Python and its packages arrive in setup |
| `npm run dev`   | Starts both servers. Open `http://localhost:5173`                                      |
| `npm run seed`  | Saves a dated backup of the database, then reloads the sample data                     |
| `npm test`      | Runs pytest, Vitest and Playwright, with at least 80% unit test coverage on each side  |
| `npm run check` | Runs the formatting, lint, complexity and type checks, gitleaks and `npm test`         |
| `npm run check:quick` | The same without the Playwright tests                                            |
| `npm run format` | Fixes the formatting of the frontend and the backend                                  |

- `seed` rebuilds and refills the tables without deleting the file. It picks up changes to the tables, and works while the app is running, including on Windows.
- A backup sits beside the database, named with the date and time, such as `accountable.backup-2026-12-08-173512.db`. If that name is taken, a number is added. Old backups stay until deleted by hand.
- With no database yet, `seed` creates one and makes no backup.
- Scripts avoid shell-specific syntax.
- `docs/STATUS.md` explains how to run the app and how to restore a backup.

## Sample data

Written out by hand for a consulting and agency business, with invented companies, `.example` email addresses and 555 phone numbers. Dates are set relative to the day it is loaded, so it looks current.

- 12 organizations across several industries, and about 35 contacts at all three statuses.
- About 45 deals from $5,000 to $100,000: 16 won (at least one in each of the last 12 months), 7 lost from various stages, 22 open across the four stages, 4 of them late and the rest closing over the coming months.
- About 80 activities, including stage entries that agree with each deal. Follow-ups: 3 overdue, 2 due today, 6 upcoming.
- A few records with nothing linked, so deleting can be tried.

- Sample data is added only when the database has no tables, so an emptied database stays empty.

## Known limitations

- **Real data is fragile.** It is one SQLite file with no export, and `npm run seed` replaces it, so `seed` saves a dated backup first. There is also no migration tool, so one is needed before the database layout changes under real data.
