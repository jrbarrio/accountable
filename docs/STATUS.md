The MVP in `docs/plan.md` is built, all phases, and waiting for your review.

## Run

Needs Node 24.15 or later, uv and, for the tests, Chrome.

- `npm install` once, then `npm run dev` and open http://localhost:5173
- `npm test` runs the backend, frontend and end-to-end tests. It runs all three even if one fails, and rejects a leftover `.only`. It never touches your data.
- `npm run seed` replaces your data with the sample data, after saving a dated backup.

## Your data

It is in `backend/data/accountable.db`. To restore a backup, stop the app and copy the `accountable.backup-<date>.db` you want, from the same folder, over `accountable.db`.

## Still open

- Not tried on Mac or Windows (R39).
- Your own run through the app (success criterion 9).
- There is no database migration tool. Add one before the first table change after the MVP.
- The dashboard and pipeline were matched to mockup C in `docs/mockups/` at 1440 wide. Board cards stay 4px narrower, which keyboard dragging needs. The spec's concerns are at its top.
