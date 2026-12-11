# Plan: sign-in, search and a user menu

Builds `intent.md` as `docs/spec.md` and `docs/specs/` now describe it. R numbers are the spec's requirements.

Two things need your decision before the build:

1. **Row level security needs raw SQL.** SQLAlchemy Core has no construct for it, and `docs/TECH_STACK.md` says no raw SQL. I propose one `ALTER TABLE … ENABLE ROW LEVEL SECURITY` statement for each table, in the migrations only, with `TECH_STACK.md` saying so.
2. **Render's region.** `render.yaml` names the one nearest your Supabase project: `oregon`, `ohio`, `virginia`, `frankfurt` or `singapore`.

## Files that change

There are five parts. Each file belongs to one part, even when it changes in two phases, so no two agents edit the same file.

| Part                                       | Covers                                                              | Phases                      |
| ------------------------------------------ | ------------------------------------------------------------------- | --------------------------- |
| A. Backend: data and sign-in               | `backend/` apart from search, `pyproject.toml`                      | 1                           |
| B. Frontend: sign-in and the app's frame   | `frontend/` apart from search, menu and theme                       | 1, a few lines in 2 and 3   |
| C. Test harness, commands, deployment, docs | The browser tests' setup, root `package.json`, `render.yaml`, `docs/` | 1, 3, `STATUS.md` in each |
| D. Search, front and back                  | Its own new files                                                   | 2                           |
| E. User menu and themes                    | The menu, the theme and their browser tests                         | 3, one test fix in 1        |

### What the parts agree on

Each part builds against these, so parts can be built at the same time.

- **Requests** carry `Authorization: Bearer <token>` and `X-Time-Zone`. A 401 or 503 reply is `{"detail": "…"}`.
- **Replies** for every record and activity gain `added_by` and `changed_by`: an email address, or null.
- **Search**, `GET /api/search?q=`, returns:

  ```json
  {
    "organizations": { "total": 8, "matches": [{ "id": 1, "name": "…", "industry": "…" }] },
    "contacts": { "total": 1, "matches": [{ "id": 1, "name": "…", "organization_name": "…" }] },
    "deals": { "total": 0, "matches": [{ "id": 1, "name": "…", "organization_name": "…", "stage": "new" }] }
  }
  ```

- **Settings** are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The environment wins over `.env`. `FRONTEND_DIST`, for the tests only, says where the built app is. It defaults to `frontend/dist`.
- **Tokens** are ES256 with a `kid`, with `iss` of `<SUPABASE_URL>/auth/v1`, `aud` and `role` of `authenticated`, `sub`, `email`, `is_anonymous` and `exp`. The keys are at `/auth/v1/.well-known/jwks.json` and the sign-up setting at `/auth/v1/settings`.
- **Frontend:** `useSession()` in `shared/session` gives `email` and `signOut()`. `personName()` and `initials()` are in `shared/people`. `SearchBox` (`crm/search/SearchBox`) and `UserMenu` (`shared/UserMenu`) take no props, and B puts them in `App.tsx`.
- **Browser tests:** `e2e/fixtures.ts` signs each test in, and gives an `api` fixture, which sends the token, to use in place of `page.request`.

### New dependencies

| Package                      | Part | Why                                                                                          |
| ---------------------------- | ---- | -------------------------------------------------------------------------------------------- |
| `psycopg[binary]`            | A    | The Postgres driver. The binary build needs nothing else installed                           |
| `alembic`                    | A    | R50 needs migrations, and the repo has no tool for them                                      |
| `pyjwt[crypto]`              | A    | Checks token signatures, which isn't something to write ourselves                            |
| `tzdata`                     | A    | Windows has no time zone data, and other systems lack the old names Chrome sends             |
| `python-dotenv`              | A    | Reads `.env`. `uvicorn[standard]` already installs it, so this only declares it              |
| `@supabase/supabase-js`      | B    | Signs in, keeps the sign-in and renews it                                                    |

Nothing else is new. The stand-in for Supabase uses Node's own `crypto`, and the menu and search box use Base UI.

### A. Backend: data and sign-in

| File | Change |
| ---- | ------ |
| `pyproject.toml`, `uv.lock` | The dependencies |
| `backend/app/settings.py` (new) | Loads `.env`, and stops with the name of a missing setting. Not in the spec's code layout, which gains it |
| `backend/app/auth.py` (new) | Checks the token, gives routes the person, and asks Supabase whether sign-ups are off |
| `backend/app/migrations/` (new) | `env.py`, which also writes SQL without a database, `script.py.mako` and the first migration: four tables with `added_by` and `changed_by`, and row level security on Postgres |
| `backend/app/db.py` | SQLite or Postgres from `DATABASE_URL`. On Postgres: a shared lock before each save, a small connection pool and a connection timeout |
| `backend/app/seed.py` | Start-up migrates and adds sample data in one transaction. `seed` refuses a database that isn't SQLite |
| `backend/app/main.py` | Sign-in and the time zone on every `/api` route, the start-up checks, serving the built app, no `/openapi.json`, the onrender.com host name, 503 when the database can't be reached |
| `backend/app/crm/tables.py` | `added_by`, `changed_by`, and 64-bit ids and deal value |
| `backend/app/crm/schemas.py` | `added_by` and `changed_by` in replies, NUL characters refused, the search shapes |
| `backend/app/crm/rules.py` | "Today" in the sender's time zone, worked out from `now()` |
| `backend/app/crm/routes/` `organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Record who added and changed. Check a close date only when it's being changed |
| `backend/tests/conftest.py` | Its own settings and signing key, a signed-in client, tables made by the migrations |
| `backend/tests/test_app.py`, `test_database.py`, `bulk_data.py` | The new settings and behavior |
| `backend/tests/` `test_auth.py`, `test_added_by.py`, `test_time_zones.py`, `test_migrations.py`, `test_built_app.py` (new) | Listed under Proof |

`queries.py`, `sample_data.py` and `routes/dashboard.py` don't change.

### B. Frontend: sign-in and the app's frame

Paths are under `frontend/src/` unless they say otherwise.

| File | Change |
| ---- | ------ |
| `frontend/package.json`, and `package-lock.json` at the repo root | supabase-js |
| `frontend/vite.config.ts` | Builds in the project's address and publishable key, and nothing else from `.env`. A build without them fails. Under Vitest they are made-up values |
| `vite-env.d.ts` (new) | Types for those two values |
| `shared/supabase.ts` (new) | The Supabase client |
| `shared/session.tsx` (new) | Loading, signed out or signed in. Signing out, and clearing what was loaded |
| `shared/SignIn.tsx`, `SignIn.module.css` (new) | The sign-in screen |
| `shared/people.ts` (new) | Names and initials from email addresses |
| `shared/SignIn.test.tsx`, `session.test.tsx`, `people.test.ts` (new) | Listed under Proof |
| `main.tsx`, `main.test.tsx` | The session around the app |
| `App.tsx`, `App.module.css`, `App.test.tsx` | The sign-in screen at every address while signed out. Phase 2 adds the search box, and phase 3 the menu in place of the toggle |
| `shared/client.ts`, `client.test.ts` | Token and time zone on each request. A 401 ends the sign-in |
| `shared/DataTable.tsx`, `crm/pipeline/Pipeline.tsx`, `crm/dashboard/Dashboard.tsx` | "Check your connection" when loading fails |
| `crm/Record.tsx` | The same wording, and the "Added by" and "Last changed by" rows |
| `crm/organizations/Organization.tsx`, `crm/contacts/Contact.tsx`, `crm/deals/Deal.tsx`, and their tests | Show those rows |
| `crm/activities/Timeline.tsx`, `crm/dashboard/RecentActivity.tsx` | Who added each entry |
| `crm/deals/DealForm.tsx`, `DealForm.test.tsx` | A saved close date can be saved again unchanged |
| `crm/types.ts` | `added_by`, `changed_by`, the search shapes |
| `test-utils.tsx`, `test-setup.ts` | A signed-in stand-in, no real Supabase client, and `matchMedia` |
| `shared/ModeToggle.tsx`, `ModeToggle.test.tsx` | Removed in phase 3 |

### C. Test harness, commands, deployment, docs

| File | Change |
| ---- | ------ |
| `e2e/supabase-stand-in.mjs` (new) | Signs in made-up accounts and publishes the key their tokens are signed with |
| `e2e/dev-test.mjs` (new) | `npm run dev:test`: stand-in, temporary SQLite and both servers on port 5373. Prints the account |
| `e2e/sign-in.spec.ts` (new) | Listed under Proof |
| `render.yaml`, `.env.example` (new) | The Render service, and the names of the settings |
| `package.json` at the repo root | `dev:test`, `build` and `start` |
| `e2e/playwright.config.ts`, `start-backend.mjs`, `settings.ts` | Run the stand-in, build into `e2e/tmp/dist`, test against FastAPI |
| `e2e/fixtures.ts` | Signing in, `api`, `DATABASE_URL` |
| `e2e/start.spec.ts` | The checks of what the web server gives away now test FastAPI |
| `e2e/dashboard.spec.ts`, `pipeline.spec.ts`, `speed.spec.ts`, `offline.spec.ts` | `api`, `DATABASE_URL`, and test names that mention the old R4 and R5 |
| `.claude/agents/ui-check.md` | Use `dev:test`, sign in (it needs the typing tool), choose the theme from the menu |
| `docs/STATUS.md`, `TECH_STACK.md`, and `spec.md` and `specs/` where the build differs | The other parts tell C what differs |

CI, `.gitignore`, `README.md` and the other browser tests don't change.

### D. Search

| File | Change |
| ---- | ------ |
| `backend/app/crm/routes/search.py`, `backend/tests/test_search_api.py` (new) | The endpoint and its tests |
| `backend/app/crm/routes/__init__.py` | Adds the search routes |
| `frontend/src/crm/search/` `SearchBox.tsx`, `SearchBox.module.css`, `useSearch.ts`, `SearchBox.test.tsx` (new) | The search box |
| `e2e/search.spec.ts` (new) | Listed under Proof |

### E. User menu and themes

| File | Change |
| ---- | ------ |
| `frontend/src/shared/` `UserMenu.tsx`, `UserMenu.module.css`, `UserMenu.test.tsx` (new) | The menu |
| `frontend/src/shared/` `theme.ts`, `theme.test.ts` (new) | Light, Dark or System, saved under the key the toggle used, so choices carry over |
| `frontend/index.html` | Applies the theme, System included, before the page is drawn |
| `e2e/menu.spec.ts` (new) | Listed under Proof |
| `e2e/dark-mode.spec.ts`, `layout.spec.ts` | Phase 1: `api`, the built script, and signing in on screen where a test blocks storage. Phase 3: the menu |

`shared/styles/` shouldn't need to change. A new color token would be E's.

## Order of work

**Before the build, by you:** answer the two decisions, set up the Supabase project and `.env` as in `docs/specs/setup.md`, and check them with `uv run course/check_supabase.py`.

**Running parts at the same time:** give each agent its own git worktree, and commit and merge between steps. Only one runs the browser tests at a time, since they share ports. Agents use `npm run dev:test`, never `npm run dev`, which is the team's real data.

### Phase 1: sign-in and the database

1. A, B and C at the same time:
   - **A:** dependencies and settings, then the database and migrations, then who added and changed and time zones, then token checking, then serving the built app. Tests go in with each.
   - **B:** the session and sign-in screen, then the token and time zone on requests, then names, "Added by" and wording.
   - **C:** the stand-in, then the fixtures and config, then `dev:test`, the commands, `render.yaml` and `.env.example`.
2. Merge them. C runs the browser tests and E moves its two specs across.
3. You read the first migration, run `npm run dev` against Supabase and sign in.

There is no way to sign out on screen until phase 3.

Done when: `npm run check` passes, and a record you add against Supabase shows your name.

### Phase 2: search

1. D builds the endpoint and the search box, with their tests.
2. B puts `SearchBox` in `App.tsx`.
3. D adds the browser tests.

Done when: `npm run check` passes, and part of a name finds an organization, a contact and a deal.

### Phase 3: the user menu

1. E builds the theme and the menu, with their unit tests.
2. B puts `UserMenu` in `App.tsx` and removes the toggle.
3. E adds and updates the browser tests. C updates `ui-check` and the docs.

Done when: `npm run check` passes, and so do the checks by hand under Proof.

Each phase also ends with a look at the slowest unit tests (`uv run pytest --durations=5`, and `npx vitest run --reporter=verbose` in `frontend/`): each must be under a second.

The plan ends with the build. `ui-check`, the review and `docs/IMPROVE.md` come later.

## Risks

| Risk | Handling |
| ---- | -------- |
| No test runs on Postgres. It differs from SQLite: a query for an id compiles to `deals.id = …::INTEGER`, so a large id would fail in the database, and a $1,000,000,000,000 deal wouldn't save in a 32-bit column | 64-bit ids and value, NUL refused, a test of the SQL the migrations write for Postgres, and a deal at the largest value saved by hand. The shared lock and the pool only ever run on the real database |
| The first migration runs on the team's database the first time the app starts there, and editing it afterwards changes nothing there | You read it first. If it has to change before the merge, delete the tables in Supabase and start again, which loses what was added |
| The stand-in and real Supabase differ, so the tests pass and real sign-in fails | The claims and addresses come from Supabase's docs, and you sign in for real at the end of phase 1, not phase 3 |
| Renewing a sign-in with no network looks like an ended sign-in, and would throw away an open form | Say "Couldn't reach Accountable" and keep the session |
| supabase-js signs out all of a person's browsers unless told otherwise | `signOut({ scope: 'local' })`. In version 2.120.0 that forgets the session before calling Supabase, so it works offline |
| Supabase says not to keep its signing keys for over 10 minutes, so a longer outage gives 503 | Keep the key set for 10 minutes, with PyJWT's per-key cache, which never expires, left off |
| A unit test passes a second: supabase-js loads in jsdom (`main.test.tsx` takes 0.68 s today), or migrations run for each backend test (the slowest takes 0.09 s) | Vitest never loads the real client. Times are checked each phase |
| Render isn't tried until the app is deployed | Its docs say the Python runtime has Node and npm, adds uv when `uv.lock` is at the root, and checks health using the onrender.com name. The first deploy confirms it |
| Render and your own `npm run dev` share the Supabase session pooler's limited connections | A pool of 5 with no overflow |
| Parts built apart don't fit together | "What the parts agree on". A change to it is made in this plan first |

## Proof

| Success criterion | Shown by |
| ----------------- | -------- |
| 1. `npm run check` passes and never touches Supabase | The tests set their own settings. CI has none, and you run the check once with `.env` filled in and the network off |
| 2. Signed out refuses, signed in works as before | `test_auth.py`, `sign-in.spec.ts`, and the existing browser tests, now signed in |
| 3. Records and activities show who added them | `test_added_by.py`, Vitest, `sign-in.spec.ts` with two people |
| 4. Search finds all three kinds in any case | `test_search_api.py`, `search.spec.ts` |
| 5. The theme is remembered, and System follows the device | `theme.test.ts`, `dark-mode.spec.ts` |
| 6. The built app runs as on Render | By hand, below |

### Unit tests: pytest

**`test_auth.py`** (R42, R43)

- Every `/api` route refuses with no token. The routes are read from the app, so a new one can't be missed.
- 401 for a bad signature, an unknown key, an expired token, the wrong issuer or audience, an anonymous or emailless person, and the publishable key on its own.
- 503 with its sentence when the keys can't be fetched.
- The app stops when sign-ups are on or a setting is missing, and starts when Supabase can't be reached.

**`test_added_by.py`** (R45)

- Adding each of the four kinds sets both from the token. A request that names a person is refused.
- Editing, moving to another stage and ticking a follow-up set only who last changed it.
- A win that makes a contact a customer marks the contact. A win for a customer doesn't.
- Reordering within a column changes neither. A stage entry is added by whoever moved the deal.
- The sample data has neither.

**`test_time_zones.py`** (R48)

- Late, follow-up status, the dashboard's day and month, and the date of a win follow the sender's time zone, either side of midnight and of a month's end.
- No time zone, or an unknown or garbled one, gives UTC's date.
- A saved close date that is still tomorrow for the sender is accepted unchanged. A new one in the future is refused, as is winning with one.

**`test_migrations.py`** (R50, R40)

- The migrations make the tables `tables.py` describes, and a deleted id isn't used again.
- In the SQL for Postgres, every table, Alembic's included, has row level security turned on.
- A SQLite database from before sign-in stops the app, and `seed` rebuilds it after a backup.
- A newer database is left alone. A failure part way leaves the database as it was.
- Supabase's connection string is accepted as pasted.

**`test_built_app.py`** (R49): the app answers at `/` and at a record's address, serves its built files, gives 404 for an unknown `/api` address and hands out nothing else from the repo.

**`test_app.py` and `test_database.py`**, added: NUL is invalid input, the onrender.com name is answered, an unreachable database gives 503, and `seed` refuses a database that isn't SQLite.

**`test_search_api.py`** (R47, phase 2): matches anywhere in a name, ignoring case beyond A to Z, with spaces trimmed. Up to 5 of each kind in name order, with the total. Names only. Each kind's second line. Empty and over-long text refused.

### Unit tests: Vitest

- **`people.test.ts`** (R46): dots, underscores, `+`, hyphens and a one-part address.
- **`SignIn.test.tsx`:** empty fields, the button while signing in, and the three failure messages.
- **`session.test.tsx`:** "Loading…" first. Any address shows the sign-in screen and keeps the address. A 401 or a failed renewal brings it back with its message, but a lost network doesn't. Signing out clears loaded data and signs out this browser only.
- **`client.test.ts`:** the token and time zone are sent, and the new connection wording.
- **`App.test.tsx`:** the sign-in gate, then the search box and menu on every screen.
- **Record pages, timeline, recent activity:** names, and "Sample data".
- **`DealForm.test.tsx`:** an unchanged close date that is tomorrow here can be saved.
- **`SearchBox.test.tsx`** (phase 2): groups, second lines and "3 more". Arrows, Enter, click and Escape. "Searching…", no match and failure. A late reply doesn't replace newer results.
- **`UserMenu.test.tsx`** (phase 3): initials and label, name and email, the ticked theme, choosing one, signing out.
- **`theme.test.ts`** (phase 3): light by default, a saved choice, System following the device as it changes, and blocked storage.

### End-to-end tests (Playwright)

- **`sign-in.spec.ts`:** every address signed out. Signing in lands on the page asked for and survives a reload. A wrong password. A refused token. With storage blocked, signing in lasts until a reload. Two people: one adds, the other edits, and the page names both.
- **`start.spec.ts`:** the new database as before. FastAPI hands out no file from the repo, and other web pages can't read the data.
- **Existing specs:** pass, signed in, with their checks unchanged.
- **`search.spec.ts`** (phase 2): finds each kind by part of a name in another case and opens it, and stays quick with 500 contacts and deals (R6).
- **`menu.spec.ts`** (phase 3): signing out in one tab signs out the other, works with Supabase unreachable, and keeps the theme.
- **`dark-mode.spec.ts`:** each theme from the menu, after a reload and at first paint. System with the device set each way. The sign-in screen, menu and search results follow the theme and pass the contrast check.
- **`layout.spec.ts`:** every screen, the sign-in screen included, fits at 1280 and 1920 wide in both modes.

### By hand, by you

1. `npm run dev` on an empty Supabase database: the sample data appears, and your own sign-in works.
2. `npm run build`, then `npm start`: sign in at `http://localhost:8000`, and save a deal at $1,000,000,000,000 (R51).
3. With only the publishable key, both of these are refused or return nothing:

   ```
   curl "$SUPABASE_URL/rest/v1/organizations?select=*" -H "apikey: $SUPABASE_PUBLISHABLE_KEY"
   curl "$SUPABASE_URL/auth/v1/signup" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" -d '{"email":"nobody@example.com","password":"not-a-real-password"}'
   ```
