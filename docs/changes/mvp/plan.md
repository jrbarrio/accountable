# Plan: building the Accountable MVP

Builds `docs/spec.md`, which serves `docs/intent.md`. R numbers are the spec's requirements. One risk still needs your decision: testing on [Mac and Windows](#risks).

## Files that change

### New

```
package.json              scripts: dev, seed, test; postinstall runs uv sync; frontend as a workspace
package-lock.json         generated
pyproject.toml            Python dependencies, installs backend/app as a package, pytest settings
uv.lock                   generated
.python-version           3.12

backend/app/
  __init__.py
  main.py                 the app and its routes; fills a new database at startup
  db.py                   connection, foreign keys on, table registry and naming rule, backup
  seed.py                 fills a new database; npm run seed: dated backup, rebuild, refill
  crm/
    __init__.py
    tables.py             organizations, contacts, deals, activities
    schemas.py            request and response shapes
    rules.py              stages, stage changes, calculations, today's date
    queries.py            reads that more than one route needs
    sample_data.py        the hand-written sample data
    routes/               __init__, organizations, contacts, deals, activities, dashboard

backend/tests/
  conftest.py             temporary database, fixed today
  test_*.py               listed under Proof
  bulk_data.py            500 contacts and 500 deals for the speed test

frontend/
  package.json, tsconfig.json, index.html
  vite.config.ts          ports, /api proxy, Vitest settings
  src/main.tsx, App.tsx   startup, navigation, routes
  src/shared/             DataTable, DeleteDialog, Picker, NotFound, client.ts, format.ts,
                          search.ts, styles/ (tokens.css for the brand, base.css)
  src/crm/                api.ts, types.ts, stages.ts (stages and statuses), StageBadge, StageBar
    organizations/        Organizations, Organization, OrganizationForm
    contacts/             Contacts, Contact, ContactForm
    deals/                Deals, Deal, DealForm
    activities/           ActivityForm, Timeline
    pipeline/             Pipeline, Board, Column, DealCard, boardState.ts
    dashboard/            Dashboard, FollowUps, Figures, RevenueChart, WonChart, Funnel,
                          RecentActivity

e2e/
  playwright.config.ts    installed Chrome, own ports, temporary database, one worker
  start-backend.mjs       empties e2e/tmp (test database and its backups), then starts the backend
  fixtures.ts             resets data, fails a test on any console error
  *.spec.ts               listed under Proof
```

Components and pages have a `.module.css` beside them where needed. Frontend unit tests sit beside the code they test. The spec's Architecture section has the rules for what may import what.

### Changed

- `docs/STATUS.md`: progress after each phase, and how to run the app.
- `AGENTS.md`: add `docs/spec.md` and `docs/plan.md` under "Where to find things", and two lines on the folder layout so later work follows it.

### Left alone

`README.md`, `docs/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/` and the brand skill. `docs/spec.md` changes only if the build shows it is wrong, and I will say so when it does. `.gitignore` already covers databases, test output and `tmp/`.

## Order of work

Each phase ends with `npm test` passing, a look in the browser, `docs/STATUS.md` updated and a pause for your review before anything is committed. Phases that touch the screen start by loading the brand skill and looking at mockup C.

### Phase 0: skeleton and trials

1. Root `package.json`, `pyproject.toml` with the backend installed as a package, an empty FastAPI app and an empty React app joined by the `/api` proxy.
2. Install current library versions and read their documentation.
3. One test each in pytest, Vitest and Playwright, so `npm test` works from the start.
4. Three throwaway trials, outside the repo:
   - six scrolling columns with a mouse drag and a keyboard drag driven by Playwright
   - a searchable picker whose "Add new" opens a dialog over a dialog
   - a TanStack Table with search and sort
5. Check that `npm run dev` starts with uv offline.

**Done when:** `npm install` then `npm run dev` shows an empty app, `npm test` passes, and the trials have confirmed the libraries or changed the choice.

### Phase 1: data, rules and sample data

1. Connection and naming rule in `db.py`, then tables and constraints in `crm/tables.py`.
2. Stage changes and calculations in `crm/rules.py`, with their tests written first.
3. Sample data, dated relative to today.
4. Fill a new database at startup, and `npm run seed` with its dated backups.

**Done when:** the rule and database tests pass.

### Phase 2: API

1. Organizations and contacts, including the delete and organization-change blocks.
2. Deals, including move and board order.
3. Activities and timelines.
4. Dashboard.

**Done when:** every endpoint in the spec is covered by a passing test.

### Phase 3: app shell, organizations and contacts

1. Brand tokens, bundled fonts, top navigation and routes.
2. The shared table: search, sort, filter, state kept in the address.
3. Forms, the delete dialog and the two record pages.

**Done when:** organizations and contacts can be managed in the browser.

### Phase 4: deals

1. Deals table, late styling and deal page.
2. Deal form: stage-driven fields, filtered contacts, "Add organization" and "Add contact".

**Done when:** deals can be managed in the browser, including one for a new company.

### Phase 5: activities and follow-ups

1. Activity box and timeline on contact and deal pages.
2. Done checkbox, edit, delete, and delete buttons in the blocked dialog.

**Done when:** a call with a follow-up can be logged, edited, completed and deleted.

### Phase 6: pipeline

1. Board, columns and cards, with the totals and share bar.
2. Dragging with immediate update and return on failure.
3. "Add deal" in each column.
4. First speed test with 500 deals, while there is still time to change course.

**Done when:** success criterion 4 passes and the board is smooth with 500 deals.

### Phase 7: dashboard

1. Opening sentence and follow-up columns.
2. Figures, revenue chart, deals-won chart, pipeline bar, funnel and recent activity.

**Done when:** success criterion 6 passes and the page matches mockup C.

It comes last because it shows what the earlier phases create and reuses the pipeline bar.

### Phase 8: final checks

1. Offline, layout and speed tests over the whole app.
2. The hand checks under [Proof](#proof).
3. Run and restore instructions in `docs/STATUS.md`.

**Done when:** I have used every action in a real browser and you give the final yes.

## Risks

### Needs your decision

- **Mac and Windows can't be tested here.** This machine runs Linux, and R39 promises all three. Someone needs to try the other two, or we add an automated run on them later. Until then I will report them as untested.

### Handled in the build

| Risk | What we do | Phase |
| --- | --- | --- |
| Newer library versions than a coding agent may know (TanStack Table 9, React Router 8, TypeScript 7, Vite 8, Vitest 5). FastAPI's test client now lists `httpx2` | Read current documentation, trial early, lock versions | 0 |
| The drag library is quiet and allows one level of scrolling | Trial the board layout first. Fall back to `dnd-kit` | 0, 6 |
| Automated mouse drags can be unreliable | Use keyboard drags for most tests, with stepped moves for the mouse ones | 0, 6 |
| A dialog over a dialog can lose focus or close both | Trial it first, test Escape and focus | 0, 4 |
| `uv` or Vite may reach for the network when starting | Download everything in `npm install`, start uv offline, test with outside requests blocked | 0, 8 |
| Stage rules have many edge cases | Keep them in one module with tests written first | 1 |
| Dates can shift by a day, since browsers read a plain date as UTC | Never convert plain dates through UTC, test west of UTC | 1, 3 |
| Sample data can break on some days, such as the 1st of a month | Test loading it on awkward dates | 1 |
| "No raw SQL" makes SQLite settings and constraints awkward | Foreign keys through `setconfig`, constraints written as SQLAlchemy expressions | 1 |
| There is no migration tool | After a table changes during the build, run `npm run seed`. Don't enter real data until the build is done. Add the tool before the first table change after the MVP | 1 to 8 |
| Port 5173 or 8000 may be taken | Fail with a clear message instead of moving to another port | 0 |
| 500 deals may make the board slow | Memoize the card lists, measure in phase 6 | 6 |
| Charts have no size in unit tests | Unit test the numbers, check the drawing in the browser | 7 |

The sample data follows the spec's 16 won deals, so the deals-won chart will look flat (spec concern 9). Say before phase 1 if you want more.

## Proof

`npm test` runs pytest, Vitest and Playwright and fails if any test fails.

### Backend unit tests (pytest)

**`test_app.py`**
- The API answers only to `localhost` and `127.0.0.1`
- An ID too big for the database is invalid input
- A date before 1900 is invalid input
- Input that can't be written back, such as NaN or half an emoji, is invalid input
- There are no documentation pages

**`test_rules.py`**
- A new stage gives its usual probability unless one is sent (R19, R20)
- Winning or losing sets today and remembers the expected date, moving back restores it, and Won to Lost keeps it (R21)
- A deal created as Won or Lost has no date to restore (R21)
- Late means open and past its close date, not due today (R24)
- Expected revenue rounds half up per deal, and totals add the rounded figures (R28, R38)
- Funnel reach for open, Won, Lost, Won then Lost, and created as Lost (R36)
- Follow-ups group as overdue, today or upcoming (R32)

**`test_database.py`**
- A new database is filled, an emptied one stays empty (R40)
- Data survives restarting the app (R4)
- Seed restores the sample data after saving a dated backup of what was there (R40)
- Running seed twice, even within a second, keeps both backups, and the first still holds the original data (R40)
- With no database yet, seed creates one and no backup (R40)
- Seed rebuilds tables that are out of date, and the backup keeps the old data (R40)
- Every constraint and index has a name
- Sample data loaded on 1 January, 1 March, 29 February and 31 December has no closed date in the future, a win in each of 12 months and the expected late deals and follow-ups (R40)

**`test_records_api.py`**
- Required fields for organizations and contacts (R11, R12)
- A contact can't change organization with an open deal, and can with only Won or Lost ones (R15)
- Each kind of linked record blocks a delete with a plain sentence, and nothing linked allows it (R18)
- The database itself refuses to orphan a record (R18)
- Record responses include the linked records (R16)

**`test_deals_api.py`**
- Required fields, whole values, probability 0 to 100, no future date once closed (R13, R21)
- The contact must be at the organization on create, on change and while open (R14)
- After a contact moves, their Won deal can be edited but not reopened without a new contact (R14)
- Winning by drag, edit or create makes the contact a customer, and moving back leaves it (R22)
- A stage change adds one "Moved from" entry, creating and reordering add none (R23)
- Reordering within a column keeps a probability set by hand (R20)
- A move saves the exact place and renumbers the column left, and new or form-moved deals go to the top (R26, R27)

**`test_activities_api.py`**
- Logged on a contact or a deal, never both, with a description and no future time (R29)
- Timelines are newest first, and a contact's includes their deals' entries by name (R30)
- Edit and delete, with stage entries delete only (R31)
- Done, then not done, and a new follow-up date marks it not done (R32)

**`test_dashboard_api.py`**
- Figures, 12 months across a new year, stage totals, funnel, 10 recent activities and every open follow-up from a small known data set (R33, R34, R35, R36, R37)
- Winning a deal and adding a follow-up change the next response (R38)
- An empty database gives zeros, not errors (R38)

### Frontend unit tests (Vitest)

| Test file | Checks |
| --- | --- |
| `shared/format.test.ts` | Money, short money, a plain date shows the same day west of UTC and keeps a year below 100 |
| `shared/search.test.ts` | Search matches any text ignoring case (R7) |
| `shared/DeleteDialog.test.tsx` | Asks first, and when blocked shows the reason and linked records with no confirm button (R17, R18) |
| `crm/stages.test.ts` | Stages and statuses sort in their own order (R8) |
| `crm/StageBar.test.tsx` | Parts and labels, hidden with no open deals (R28, R35) |
| `crm/deals/DealForm.test.tsx` | Defaults, fields following the stage, only the organization's contacts plus a moved one (R13, R14, R20, R21) |
| `crm/pipeline/boardState.test.ts` | A move updates stage, probability, order, totals and shares at once, and a failed save puts it back (R26, R28) |
| `crm/dashboard/FollowUps.test.tsx` | The opening sentence for none, one and many, and empty columns (R32, R37) |
| `crm/dashboard/Funnel.test.tsx` | Share of New, including when there are no deals (R36) |

### End-to-end tests (Playwright)

| Test file | Checks |
| --- | --- |
| `start.spec.ts` | A new database lands on the dashboard (run first, with no reseed), all five sections have data and are reachable, record addresses survive a reload, the web server does not hand out the database or let in pages from other addresses (R1, R2, R40) |
| `organizations.spec.ts` | Add, search, sort, edit, delete, blocked delete, still there after reload (R4, R7, R8, R9, R11, R17, R18) |
| `contacts.spec.ts` | The same for contacts, filter by status, linked records, blocked organization change (R10, R12, R15, R16) |
| `deals.spec.ts` | The same for deals, late rows, a deal with a new organization and contact, a value over the limit, a two-digit year refused (R13, R16, R24) |
| `pipeline.spec.ts` | Mouse drag between columns, also with reduced motion on, keyboard drag up and down, reload, totals before the save returns, add in a column, win and move back, late cards, blocked reopening (R14, R19, R21, R22, R25, R26, R27, R28) |
| `activities.spec.ts` | Log, order, stage entries, contact timeline, edit, delete, follow-up done and not done, an incomplete follow-up date and a year before 1900 refused, an untouched time stays current (R23, R29, R30, R31, R32) |
| `dashboard.spec.ts` | Figures equal the sums of the deals, charts draw, the funnel tapers beside its stages, changes appear without reload, a follow-up link focuses the activity box (R33, R34, R35, R36, R37, R38) |
| `offline.spec.ts` | With outside requests blocked, every section works in the brand fonts and none is attempted. Saves still go through when the browser says it is offline (R4, R5) |
| `layout.spec.ts` | At 1280×720 no sideways scrolling and columns at least 180px. A long link wraps in the dashboard lists and the blocked delete dialog. Saves screenshots at 1280 and 1920 wide (R3) |
| `speed.spec.ts` | With 500 contacts and deals, tables and board show within 2 seconds, search keeps up, a drag works (R6) |

### Checks by hand

- From a fresh clone, run `npm install`, turn the network off, then `npm run dev` (R5, R39).
- Compare the real database before and after `npm test`. It must be unchanged, with no new backup beside it (R41).
- Look at every screen against the brand and mockup C (R3).
- From the dashboard, pick a follow-up, log a call and set the next one.
- Use every section and action in a real browser with no console errors, then you do the same.
- Try Mac and Windows (R39), if you have the machines.

### Success criteria

| Intent criterion | Proved by |
| --- | --- |
| 1. Start and land | `start.spec.ts`, fresh clone check |
| 2. Manage records | `organizations`, `contacts` and `deals` specs, `test_database.py` |
| 3. Filter and links | `contacts.spec.ts`, `deals.spec.ts` |
| 4. Pipeline | `pipeline.spec.ts`, `test_deals_api.py` |
| 5. Timelines and follow-ups | `activities.spec.ts`, `test_activities_api.py` |
| 6. Dashboard figures | `dashboard.spec.ts`, `test_dashboard_api.py` |
| 7. Look | `layout.spec.ts` screenshots, checked by eye |
| 8. A normal week | The follow-up walkthrough |
| 9. Final check | My run through the app, then yours |
