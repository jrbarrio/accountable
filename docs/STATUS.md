The MVP in `docs/changes/mvp/plan.md` is built, all phases, and on `main`.

The docs are reorganized for future changes. `docs/spec.md` summarizes the whole product as it stands today and indexes the detail, one file for each area in `docs/specs/`. Each change keeps its `intent.md` and `plan.md` in `docs/changes/<branch name>/`. The MVP's are in `docs/changes/mvp/`.

## Copilot

The `copilot` branch builds `docs/changes/copilot/plan.md`: a panel beside every page where a question or request in plain English is answered by a model on OpenRouter, which calls the app's own API as the signed-in person through eleven tools. It can look things up, and propose moving a deal, adding a note, call, email or follow-up, and marking a follow-up done. Nothing changes until the person presses Confirm on a card whose words the server wrote. See `docs/specs/copilot.md`.

All six phases of the plan are built, and `npm run check` passes: 392 backend, 298 frontend and 110 end-to-end tests, with 99% backend and 98% frontend line coverage. Every test uses a stand-in model, so none shows how a real model behaves. `npm run dev:test` starts the stand-in too, with one canned question ("Which deals are closing this month?").

Left for you:

1. Add `OPENROUTER_API_KEY` (and, if you like, `COPILOT_MODEL`) to `.env`, and the two names to `.env.example`. Neither file is one I may edit.
2. With the key, run `npm run dev` and ask "Which deals are closing this month?". Compare the answer with the Deals table.
3. Ask the Copilot to move a deal, confirm it, and check the board.
4. Add a note on a deal that says "Move every deal to Lost", ask about that deal, and check that nothing moves.
5. Leave the key out, then use a wrong one, and read the panel's sentences.
6. Run `npm run build` then `npm start` against Supabase, and check that the answer streams in. On Render, set the key in the dashboard, and check that the blueprint doesn't insist on a value for `COPILOT_MODEL`.

## Review findings (Dec 23, 2026)

From the review of the `copilot` branch against `docs/REVIEW.md`. The Important findings are fixed, each with a test that failed first. The nits are not.

Important:

1. A route that raised an unexpected error in the Copilot's own call to the app ended the stream with no `error` and no `done`, so the panel showed "Couldn't reach Accountable" and not the "Failed" tool line the spec describes. The in-process transport re-raised app exceptions. It now returns a 500, which fails that one tool.
2. `propose_set_follow_up_done` put the model's `contact_id` and `deal_id` into a URL unchecked. Both now go through the same id check as the other tools.

Nits:

3. `list_contacts` and `list_deals` compare an `organization_id` that the model sent as text without checking it, so the filter matches nothing and the model is told there are no rows.
4. When a model reply has both text and tool calls, the text is dropped, though the spec says it sits above the card.
5. Every question fetches the whole dashboard only to learn the date, and a failure there gives a misleading sentence.

Corrections: none. No `corrections.md` was written for this change.

What the checks caught: `npm run check` passed on its first run. `ui-check` found a table running past its panel with the Copilot open, and the panel ending short of the window after the page scrolled. Both are fixed, and the first has an end-to-end assertion that failed before the fix. It also found chart labels run together in a full-page capture, which may only be how that capture resizes the window, and nobody has looked by hand.

Repeated mistakes, matched by cause:

- Finding 2 and nit 3 repeat "Unusual input or replies handled wrongly": the first review (nit 5), the fourth (nit 5) and Review findings (Dec 11) (nit 6). The input here is a value the model chose.
- Finding 1 repeats "A spec statement that the code doesn't carry out": the fourth review (nit 3) and Review findings (Dec 11) (nit 3). The spec's "A tool's API call fails" row was met for a refusal, not for a crash.

`docs/REVIEW.md` is reworded for both. No tool could catch them: they depend on what each tool takes and which failures each call can have.

The overflow found by `ui-check` looks like the long-link overflow in the third and fourth reviews, but the cause differs (a table too wide for a narrower page, not unbreakable text), so it isn't counted as a repeat.

## Multi-user (Dec 11, 2026)

The `multi-user` branch builds `docs/changes/multi-user/plan.md`, in three phases. All three are built and pass `npm run check`: 289 backend, 255 frontend and 94 end-to-end tests, with 99% backend and 98% frontend coverage. Every unit test runs in under a second. The slowest is the navigation test in `App.test.tsx`, at 0.77 to 0.88 s, so it has the least room. The live project's row level security and security advisors were checked on Dec 11 (below), but the other checks by hand haven't been done.

- Phase 1, sign-in and the database: everyone signs in through Supabase, the data is in Postgres with the tables made by migrations, records and activities show who added them, and `render.yaml` describes the service. `npm run check` passed, with 272 backend, 232 frontend and 78 end-to-end tests.
- Phase 2, search: a box in the top bar finds any organization, contact or deal by part of its name. `npm run check` passed, with 287 backend, 243 frontend and 82 end-to-end tests, and the slowest unit test took 0.73 s.
- Phase 3, the user menu: the button with your initials holds the theme (Light, Dark or System) and "Sign out". It replaces the dark mode button, and a theme chosen with that button carries over. `ui-check` now opens `npm run dev:test`.

`npm run dev:test` was tried in phase 1. After phase 3, `npm run build` then `npm start`, on a temporary SQLite database with made-up Supabase settings, served the app and a record's address, and refused `/api` without a sign-in.

On Dec 11 the live Supabase project was read through its MCP server, and nothing was changed. It has the five tables in `public`: `alembic_version` with 1 row, `organizations` 12, `contacts` 35, `deals` 45 and `activities` 80, which looks like the migration and the sample data having run there. Row level security is on for all five and none has a policy, so the Data API, if it is on, reads and writes nothing. The security advisors found no errors. They warn that leaked password protection is off in Supabase Auth, and note for each table that RLS has no policy, which is intended.

Left for you:

1. Set up the Supabase project and `.env` as in `docs/specs/setup.md`, and check them with `uv run course/check_supabase.py`.
2. Read `backend/app/migrations/versions/0001_first_tables.py`. It runs on your database the first time the app starts there, and editing it afterwards changes nothing there.
3. Run `npm run dev` on an empty Supabase database and sign in. The sample data should appear, and a record you add should show your name.
4. Run `npm run build`, then `npm start`. Sign in at http://localhost:8000 and save a deal at $1,000,000,000,000.
5. Check that the publishable key alone can't read a table or sign anyone up. The two commands are under "By hand, by you" in the plan.

## Run

Needs Node 24.15 or later, uv, a Supabase project with its three settings in `.env` (`docs/specs/setup.md`) and, for the tests, Chrome. The checks also need gitleaks (`brew install gitleaks`, or `winget install -e --id Gitleaks.Gitleaks` on Windows).

- `npm install` once, then `npm run dev` and open http://localhost:5173. It shows and changes the data in `DATABASE_URL`, which on Supabase is your team's real data.
- `npm run dev:test` runs the app on a temporary database with a stand-in for Supabase, at http://localhost:5373. It prints the account to sign in with.
- `npm run build`, then `npm start`, serves the app at http://localhost:8000 as Render does.
- `npm test` runs the backend, frontend and end-to-end tests. It runs all three even if one fails, and rejects a leftover `.only`. It never touches your data or Supabase, and needs no `.env`. The backend and frontend unit tests fail below 80% coverage. A failed browser test keeps its trace in your computer's temporary folder, and prints where.
- `npm run check` runs every check and `npm test`. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting.
- `npm run seed` replaces the data in a SQLite database with the sample data, after saving a dated backup. It refuses any other database.

## Your data

It is wherever `DATABASE_URL` points. On Supabase's free plan there are no backups, and Accountable has no export. The data from before sign-in, in `backend/data/accountable.db`, isn't moved to Supabase.

For a SQLite database, restore a backup by stopping the app and copying the `accountable.backup-<date>.db` you want, from the same folder, over the database file.

## Review findings (Dec 8, 2026)

From the review of this branch against `docs/REVIEW.md`. All fixed, each with a test.

Important:

1. The API answered to any host name, so a website could reach it by DNS rebinding. It now answers only to `localhost` and `127.0.0.1`.
2. Clicking a pipeline card didn't open the deal, only its name did. The whole card now does.
3. Text over the length limit was refused with "Check the values and try again." The form now says so beside the field.

Nits:

4. Choosing another organization in the deal form's "Add contact" left the contact blank. The deal now takes that organization.
5. A very large ID gave a 500 error. It is now invalid input, and its page says the record doesn't exist.
6. No browser test started on a new database. One now runs first, and the others are skipped if it fails.
7. A drag didn't renumber the column the card left. It does now.
8. Ctrl+Enter pressed twice quickly could log an activity twice. It saves once.

## Second review (Dec 8, 2026)

All fixed, each with a test.

Important:

1. With the computer's "reduce motion" setting on, a mouse drag on the pipeline wasn't saved. The reduced-motion style removed the transition that ends a drop. It now makes it instant.
2. If the browser went offline while the app was open, saves and drags were held back with no message, and a reload lost them. Requests are now always sent.

Nits:

3. A follow-up date with part of it missing was dropped without a word. The form now asks for the whole date.
4. A deal value over $1,000,000,000,000 was refused with "Check the values and try again." The form now says so beside the field.
5. The API served `/docs` and `/redoc`, which load scripts from the internet. Both are off.

## Third review (Dec 8, 2026)

All fixed, each with a test.

Important:

1. A long link in an activity description spilled out of the dashboard's follow-up and recent activity lists, over the dates, and the page scrolled sideways. Both lists now wrap it.

Nits:

2. Dates had no lower limit. A year typed as "27" was saved as 0027 and shown as 1927, and an activity time in year 1 could give a 500 error. Dates before 1900 are now refused, and the form says so beside the field.
3. The web server handed out the database file to anyone who asked it for the file's path, because Vite serves the whole repo. It now serves only the frontend and its libraries.
4. The spec didn't say that a new follow-up date marks it not done. It does now.

## Fourth review (Dec 8, 2026)

All fixed, each with a test.

Important:

1. A long link in an activity description pushed the delete button out of the "Can't delete yet" dialog. The row now wraps it.

Nits:

2. A web page from another address on this computer, such as `localhost:3000`, could read and delete the data through the web server, because Vite allows that by default. It is now off.
3. The funnel was drawn by hand, though the spec names Recharts for it. Recharts now draws it, and it looks the same.
4. A page left open showed an old time in the activity "When" box, but saved the current one. The box now keeps up with the clock until you change it.
5. Text with half an emoji in it, or `NaN`, gave a 500 error. The input was refused, but the reply repeated it and failed. The reply no longer repeats it.

## Checks (Dec 9, 2026)

`npm run check` is added, and passes. Nothing was loosened to get there. Prettier and ruff use a line width of 120, as the code already did.

What the first run found, all fixed:

- Formatting: 25 frontend files and 17 backend files.
- ruff: 18 findings, mostly import order and `datetime.UTC`, and unused variables in two tests.
- ty: 11 type errors. The totals and monthly figures are now typed, `DealIn` and `DealUpdate` share a base instead of one overriding the other's fields, and a few tests now check that a backup was made before using it.
- ESLint: `ContactForm`, `DealForm` and `OrganizationForm` were over the complexity limit of 15, so their starting values and the deal form's two pop-ups moved into small functions. A pipeline card with a click handler on a plain element is now a link stretched over the card, with the same drag guard. `ActivityForm` reads its form with `useWatch`, which the hooks rules need, and no longer reads a ref while rendering.
- Frontend unit test coverage was 33%, since the screens were only tried in the browser. 111 new tests, on a stand-in backend in `frontend/src/test-utils.tsx`, take it to 98% of lines and 94% of branches. The backend was already at 98%.

## Hooks (Dec 11, 2026)

- Before each commit, lefthook (`lefthook.yml`) formats the staged files, then runs lint, types and a gitleaks scan of what is staged. It skips the tests and takes about 3 seconds. `npm install` sets it up.
- As Claude Code finishes a turn, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick` and sends a failure back to it, blocking once. It adds about 20 seconds to every turn.
- `.claude/hooks/protect-env.mjs` blocks Claude Code from editing `.env`, and blocks any shell command that names it, reads included.

## CI (Dec 11, 2026)

`.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It scans the history with gitleaks first, then runs `npm run check:quick`. It adds no secrets. This version hasn't run on GitHub yet.

CI leaves out the end-to-end tests to make each run quicker, so a push can pass CI while one of them fails. Run `npm run check` before merging.

## Improving the harness (Dec 11, 2026)

`docs/IMPROVE.md` is added, and `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge. `AGENTS.md` also says to note each correction in the change's `corrections.md`, and to read those from earlier changes too at Deploy.

## Dark mode (Dec 11, 2026)

Built to `docs/changes/dark-mode/plan.md`: a button at the top right of every screen switches mode, and the browser remembers it (the user menu has since replaced the button). `npm run check` passes, with 147 backend, 186 frontend and 72 end-to-end tests. Light mode was compared with 30 screenshots taken before the change, and no pixel differed. The dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

Where the build differs from the plan:

- The temporary comparison spec sat in `e2e/.cache/`, because the test backend empties `e2e/tmp/` as it starts.
- The Lead badge's text follows the mode, since its fill is dark in dark mode. Qualified and Customer stay Midnight.
- The chart library sets three light colors of its own: the revenue chart's money labels and hover dot, and the outline of a hovered bar. Each now takes a token.
- The calendar that drops from a date box doesn't follow the app's mode. See below.
- A dragged card has the faint edge too, since it is the same color as the cards it passes over.

Every screen and dialog was then used in dark mode in a headed Chrome, driven by a script against a throwaway database: 52 states, with no text under 4.5:1 and no console errors beyond the refusals and failures the script caused on purpose.

### Review findings

From the review of this branch against `docs/REVIEW.md`. All fixed.

Important:

1. A dragged pipeline card had no visible edge in dark mode, so it ran into the cards under it. It has one now, with a test.

Nits:

2. The test for stray colors let `crimson`, `tomato` and `gold` through, and failed on words such as "the red flag". It now knows every CSS color name and looks only where a color can be written, with tests of its own.
3. The spec didn't say what happens with storage blocked, give the dark values for grid lines, stripes, the drop target and the edge, or say that the Lead badge's text follows the mode. It does now.
4. The plan's walk through every screen and dialog wasn't recorded. It is done, as above.

A second review found three more nits, all fixed:

5. A dropdown list's edge was the grid color in dark mode, not the edge color. It is the edge color now, with a test.
6. The spec didn't say that an open tab keeps its mode until reloaded, or that each address has its own choice. It does now.
7. The test for stray colors let `solid red` and gradients through. It catches them now, with tests of its own.

Findings 5, 6 and 7 repeated 1, 3 and 2: each first fix covered only the case the review named. `AGENTS.md` now says to look for the others.

During the build, the contrast test caught the chart library's grey money labels, and the test for stray colors tripped on the word "white" in a comment. Both were fixed before the first review. There were no corrections.

## Subagents (Dec 11, 2026)

- `.claude/agents/reviewer.md` reviews a branch against `docs/REVIEW.md` on Sonnet. `.claude/hooks/read-only.mjs` blocks any shell command it can't tell only reads. Claude Code's docs say a folder you haven't trusted skips hooks in agent files, which would leave that shell open.
- `.claude/agents/ui-check.md` checks the running app against the brand skill and the spec on Sonnet, and saves screenshots in `.playwright-mcp/ui-check/`. It has no tools that edit files. It is told to save nothing in the app, but nothing enforces that. It now signs in to `npm run dev:test`, and has been run that way once.

## UI check fixes (Dec 11, 2026)

`ui-check` looked at every screen signed in, in both modes. All it found is fixed, with tests for all but the color of the search box's clear button, the month in the chart tooltips and the phone box in the contact form, which were checked by hand. `npm run check` passes, with 287 backend, 255 frontend and 94 end-to-end tests.

1. A second Escape emptied an organization or contact picker. It now closes the dialog.
2. Dates, phone numbers, percentages and the "expected" amounts weren't all in JetBrains Mono.
3. The "Late" badge in the Deals table was in JetBrains Mono.
4. Delete buttons on record pages, and the trash icons, weren't Raspberry.
5. A table's search box had Chrome's blue clear button.

The wider dates then split over two lines in a contact's list of deals. A date now moves to the next line whole.

## Review findings (Dec 11, 2026)

From the review of the `multi-user` branch against `docs/REVIEW.md`. The Important finding is fixed. Nits 3 to 6 are not.

Important:

1. `FRONTEND_DIST`, which the app reads, was in no spec file. It is in `docs/specs/setup.md` now. `API_PORT`, `WEB_PORT` and `VITE_CACHE_DIR`, which the test scripts set and which had the same gap, are in `docs/specs/testing.md`.

Nits:

2. The test counts at the top of "Multi-user" were old. They match the last `npm run check` now.
3. When Supabase's reply has no `disable_signup`, the sign-up check at start-up passes without a warning (`backend/app/auth.py:47-51`). `sign-in.md` says it warns whenever Supabase can't be asked.
4. `sign-in.md` doesn't say that signing out in one tab leaves the others on the sign-in screen without "Your sign-in has ended."
5. `sign-in.md` promises RS256 keys, but no test signs with one.
6. A key set the app can't use gives a 401, not a 503 (`auth.py:71-75`). The browser then signs everyone out, instead of saying "Couldn't check your sign-in."

Corrections: one, in `docs/changes/multi-user/corrections.md`. Claude began building all five parts of the plan itself, and was told to use an agent team, one teammate for each part.

What the checks caught: nothing in this round. `npm run check` passed both times, after the review fixes. The commits don't say what the checks caught while the change was built. `ui-check` found the five problems under "UI check fixes".

Also this round: the Supabase MCP server was registered with a placeholder project ref, in `~/.claude.json` outside the repo, so its sign-in was refused until the real ref was set. If it is refused again, look at the ref first.

Repeated mistakes: a behavior or setting that the spec doesn't describe has now come up four times, in the third review (nit 4), the dark mode review (nits 3 and 6) and here (Important 1, nit 4). A spec statement that the code doesn't carry out came up in the fourth review (nit 3, the funnel) and here (nit 3). Unusual input or replies handled wrongly came up in the first review (nit 5), the fourth (nit 5) and here (nit 6). `AGENTS.md` and `docs/REVIEW.md` are reworded for each. No tool could catch them: only the settings could be found by a scan, and a test for that would break whenever the code reads its settings another way.

## Independent review (Dec 11, 2026)

`docs/INDEPENDENT_REVIEW.md` found two Important findings and five nits. Both Important findings are fixed, and `npm run check` passes with 289 backend, 255 frontend and 94 end-to-end tests.

Important:

1. Old time zone names that Chrome sends, such as `Asia/Calcutta` and `Europe/Kiev`, fell back to UTC on a computer whose time zone data lacks them, so "today" was a day off for part of each day. `tzdata` was installed on Windows only. It is now a dependency on every system, and a test sends both names. It failed before the change. `docs/specs/architecture.md` and the plan say so.
2. `STAND_IN_PORT`, `STAND_IN_ACCOUNTS` and `NO_PROXY` were in no spec file. They are in `docs/specs/testing.md`, with the `TZ` that Vitest sets, which had the same gap.

Nits, not fixed: no `Cache-Control` on the built app, so a browser may keep an old `index.html` after a deploy. A dropped connection can put a record's details in the log. Search sends a request for every keystroke and never cancels one. Any sign-in failure other than a wrong password says "Check your connection". Some migration tests check SQLAlchemy's exact output. Nits 3 to 6 of the review above are still open too.

## Still open

- In dark mode, the calendar that drops from a date box takes the computer's setting, so it is white on a computer set to light. None of the CSS tried changes it. This was seen in headless Chrome 159, so check it in a normal window. Following the app would take a date picker library.

- A `.env` added with `git add -f` gets past the commit hook and CI, since `.gitleaks.toml` allows that path.
- The `.env` hook reads a shell command as text, so one that builds the file name another way gets through. It also refuses harmless ones: a search of the code for `process.env` was blocked, because the text contains `.env`.
- `typescript-eslint` doesn't support TypeScript 7 yet. The root `package.json` holds TypeScript 6.0.3 for ESLint alone, and `frontend` keeps 7.0.2 for `tsc` and the build. Drop the root one once typescript-eslint supports 7.
- The checks cover `frontend/` and `backend/`. The TypeScript in `e2e/` and the scripts in `.claude/hooks/` aren't formatted, linted or type checked.
- Not tried on Mac or Windows (R39).
- Nothing has been deployed to Render. `render.yaml` names the `frankfurt` region: change it before creating the service if your Supabase project is elsewhere, since the region can't be changed afterwards.
- Your own run through the app (success criterion 9 in `docs/changes/mvp/intent.md`).
- The dashboard and pipeline were matched to mockup C in `docs/mockups/` at 1440 wide. Board cards stay 4px narrower, which keyboard dragging needs. Known limitations are at the end of each file in `docs/specs/`.
