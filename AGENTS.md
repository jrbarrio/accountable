# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written here. Follow it
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` and `plan.md`. The MVP's are in `docs/changes/mvp/`

Read only the current change's folder, the one named after the current branch. The other folders are history, apart from their `corrections.md`, which you also read at Deploy to spot a repeated mistake.

When the person corrects you, note it straight away in `corrections.md` in the current change's folder.

Code is grouped by business area: `backend/app/crm/` and `frontend/src/crm/`. A later area gets its own folder beside them.
`db.py` and `shared/` never import from an area, and the CRM never imports from a later one.

## Tests

`npm test` runs all the backend, frontend and end-to-end tests, and fails if any fail. It needs Chrome.

## Checks

`npm run check` runs Prettier and ESLint on the frontend, `ruff format` and `ruff check` on the backend, `tsc` and `ty`, gitleaks, and `npm test` with at least 80% unit test coverage. It fails if any of them fail. It needs Chrome and gitleaks.

`npm run check:quick` is the same without the end-to-end tests, and `npm run format` fixes the formatting.

Fix what a check finds. Never loosen a rule, and ask first if one doesn't suit the project.

## Finishing work

Run `npm run check` and fix any failures.
Describe new behavior in `docs/spec.md`, including what happens when something fails and each limit the plan accepts.
When you fix a review finding, look for other cases of the same mistake and fix those too.
Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.
