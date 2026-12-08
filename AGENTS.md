# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/spec.md`: requirements and design
- `docs/plan.md`: how the MVP was built, and its tests

Code is grouped by business area: `backend/app/crm/` and `frontend/src/crm/`. A later area gets its own folder beside them.
`db.py` and `shared/` never import from an area, and the CRM never imports from a later one.

## Tests

`npm test` runs all the backend, frontend and end-to-end tests, and fails if any fail. It needs Chrome.

## Finishing work

Run `npm test` and fix any failures.
Update `docs/STATUS.md` when you finish a piece of work
