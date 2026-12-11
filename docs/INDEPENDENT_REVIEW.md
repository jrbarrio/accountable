# Independent review: `multi-user` against `main`

Reviewed with `docs/REVIEW.md`: 8 commits, 138 files, style skipped. Read `intent.md`, `plan.md`, `docs/spec.md` and every area file, then the backend, the frontend, the browser-test harness and the new tests.

**Result: two Important findings and five nits.** The first Important finding is a real bug that I reproduced. The second breaks a rule in `AGENTS.md`. I found no way past the sign-in check.

What I ran: the backend suite (287 passed) and the frontend suite (255 passed), which match `STATUS.md`. The slowest unit test is 0.86 s (`App.test.tsx`), so the under-a-second rule holds with little room. I also ran small probes against the app's own fixtures, and Chrome 159 through Playwright to read its time zone. All scratch files stayed outside the repo.

What I did not run: `npm run check`, the Playwright suite, or anything against Supabase or `.env`. Render's image is unchecked.

## Important

### 1. Legacy time zone names fall back to UTC, so R48 fails for whole regions

**Where:** `pyproject.toml:13` (`tzdata` only on Windows), `backend/app/crm/rules.py:27-33` (an unknown name quietly becomes UTC), `docs/specs/architecture.md:72`. `plan.md:50` made the Windows-only choice on the assumption that Linux and Mac have the full time zone database.

**Evidence:**

- Chrome 159 reports the old IANA names, not the current ones, for many places: `Asia/Calcutta` (India), `Asia/Katmandu`, `Asia/Saigon`, `America/Buenos_Aires`, `Europe/Kiev`, `Asia/Rangoon`. `frontend/src/shared/client.ts:24` sends exactly what Chrome reports.
- On this machine (Ubuntu 26.04, `tzdata` 2026f, no `tzdata-legacy`) `ZoneInfo` doesn't know any of them, so each gets UTC's date. `Asia/Kolkata`, the current name, works.
- With the project's own fixtures, at 20:00 UTC on Dec 8, which is 01:30 on Dec 9 in India:
  - `GET /api/dashboard` says today is **Dec 9** for `Asia/Kolkata` and **Dec 8** for `Asia/Calcutta`.
  - Saving a negotiation deal as Won with close date Dec 9, which is what the form fills in from the browser's date, returns **200** for `Asia/Kolkata` and **422 "A Won or Lost deal can't have a close date in the future."** for `Asia/Calcutta`.
- `test_time_zones.py` only uses names this machine knows, and the spec says unknown means UTC, so nothing catches it.

**Effect:** for those people, in the hours when their date and UTC's differ, Late, Overdue, Today and Won this month are a day off. That is the first 5½ hours of the day in India and the last 3 in Argentina. East of UTC, winning or losing a deal with the form's own date is also refused, with a message that makes no sense. Nothing is logged.

**Fix:**

- Make `tzdata` a dependency on every platform. `zoneinfo` uses the system's data first and the package for names the system lacks. In a throwaway environment with the package, all six names above resolve.
- Add a test with `Asia/Calcutta` and one with `Europe/Kiev`.
- Update `architecture.md:72`, and say in R48 or the Rules paragraph what "unknown" covers.

### 2. Two environment variables the code reads are in no spec file

`e2e/supabase-stand-in.mjs:163-167` reads `STAND_IN_PORT` and `STAND_IN_ACCOUNTS`, which `e2e/playwright.config.ts:33-35` sets. `docs/specs/testing.md:9` lists `FRONTEND_DIST`, `API_PORT`, `WEB_PORT` and `VITE_CACHE_DIR`, and stops there. `AGENTS.md` asks for each variable "even one only the tests set". `backend/tests/conftest.py:78` sets `NO_PROXY` for the same reason, so that one is also missing.

This is the gap `STATUS.md` already lists as repeated four times, and it is the same shape as the last review's Important 1. **Fix:** add the names, and what each does, to that paragraph of `testing.md`.

## Nits

1. **The built app is served with no `Cache-Control`** (`backend/app/main.py:70`). Pages and files come with `ETag` and `Last-Modified` only (I checked the headers). By HTTP's own rules a browser may reuse `index.html` without asking, for a share of the time since it was built. After a redeploy the old page points at hashed files that no longer exist, and a missing built file is a 404 by design (`test_built_app.py`). So a person could see a blank page until they reload. I did not reproduce this in a browser. Marking `index.html` `no-cache` would avoid it.
2. **A dropped connection puts record data in the log** (`main.py:58`). `logger.error("… %s", error)` writes SQLAlchemy's whole message, which includes `[parameters: {...}]`. If a connection drops during an insert, that is the contact's name, email and phone, in Render's logs. I confirmed the format. Log the exception's class and its first line, or build the engine with `hide_parameters=True`.
3. **Search sends a request for every keystroke and never cancels one** (`crm/search/useSearch.ts`, `shared/client.ts`). Each request reads every name in three tables and holds one of the 5 connections the pool allows (`db.py:57`, no overflow). Typing a word puts a burst of them in the queue beside saves. TanStack Query's abort signal isn't passed on. A short debounce, or passing the signal, would help. I did not measure it against Postgres, so this is a risk and not a failure.
4. **Any sign-in failure other than a wrong password or too many tries says "Check your connection"** (`shared/SignIn.tsx:11-15`). A banned person, an unconfirmed email (setup step 2 says to tick Auto Confirm, and it is easy to miss) or a Supabase 500 all get that wording. The spec only gives it for "can't be reached". Show it only when `status` is 0.
5. **Some migration tests check SQLAlchemy's exact output** (`backend/tests/test_migrations.py:96,103,109`: `id BIGSERIAL NOT NULL`, `::BIGINT`, `%(id_1)s`). They are the only Postgres coverage, so the idea is right, but a SQLAlchemy upgrade that changes the spacing or the cast style would fail them with no change in behavior. `STANDARDS.md` asks for tests not tied to implementation specifics. Checking the column types and the RLS statements would hold up better.

Nits 3 to 6 of the Dec 11 review in `STATUS.md` are still open. `auth.py` and `sign-in.md` haven't changed since the build commit, and no test signs with RS256. I didn't count them above, to stay within five.

## The five passes

**Bugs.** The rest held up where I pushed on it:

- Tokens with an `alg` that doesn't match the key (RS256, HS256, `none`, ES384) get 401, never a 500.
- An unknown key id can force only one key refetch per 30 seconds, because PyJWT's cooldown applies.
- Unauthenticated HEAD, OPTIONS, `//`, `%2F` and unknown methods leak nothing.
- Hostile `X-Time-Zone` values (`../`, NUL, a 5,000-character name, directories, non-TZif files) never raise. They fall back to UTC.
- The Postgres SQL has 64-bit ids, `BIGSERIAL`, the checks, and row level security on all five tables.
- The sample data uses `inserted_primary_key`, so Postgres's sequence stays in step with it.
- The deal close-date rules agree between `DealForm.tsx` and `deals.py` for every stage change I traced.

**Security.** The token check, the 401 and 503 split, the startup sign-up check, the Host check and RLS all work as the spec says. Only `SUPABASE_URL` and the publishable key go into the bundle. Tracked files hold no real keys, project refs or passwords; `STATUS.md` mentions the MCP placeholder but not the ref itself. Nit 2 is the only leak I found.

**Matches the spec and plan.** R42 to R50 each have code and a test. R51 and the plan's "By hand, by you" checks (a record added against Supabase showing your name, a $1,000,000,000,000 deal, the publishable key refused by the Data API and sign-up) are listed as not done in `STATUS.md`, so I can't judge them from the code. The dependencies are exactly the plan's list. Each failure the spec names has code and a test, except where listed above. Several files outside the plan's tables changed (`Picker.tsx`, `DealCard.tsx`, `Column.tsx`, `DeleteRecord.tsx`, `base.css` and others). `STATUS.md` traces them to the `ui-check` fixes, and `design.md` and `records.md` describe them, so I don't count them.

**Described by the spec.** Finding 2, plus finding 1's wording. All 14 area files are in the index in `docs/spec.md`. The new files and code paths I traced are in their area files.

**Matches STANDARDS.md.** `db.py`, `auth.py`, `settings.py` and `shared/` import nothing from an area. I found no commented-out code or abstraction ahead of need. Nit 5 is the one place a test leans on implementation detail.
