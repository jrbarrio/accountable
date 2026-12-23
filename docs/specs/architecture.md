# Architecture

Part of [the spec](../spec.md). Each area's own tables, rules and endpoints are in its area file.

## Code layout

```
package.json              npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock   installs backend/app as a package
render.yaml               the Render service
.env.example              the names of the settings
backend/
  app/
    main.py               builds the app, adds each area's routes, serves the built frontend
    settings.py           reads the settings from the environment and .env
    db.py                 connection, shared table registry, backup
    auth.py               checks the token, and says who is asking
    seed.py               fills a new database, and npm run seed
    migrations/           changes to the tables
    copilot/
      routes.py           chat and apply
      api.py              the app's own API, called as the signed-in person
      agent.py            the loop: ask the model, run its tools, stream what happens
      model.py            asks OpenRouter, and turns its failures into sentences
      tools.py            the tools, and the calls they make to the app's own API
      changes.py          the words for each change, and applying a confirmed card
      prompt.py           the instructions the model is given
    crm/
      tables.py           tables (SQLAlchemy Core)
      schemas.py          request and response models (Pydantic)
      rules.py            stage moves, calculations, today's date
      queries.py          reads that more than one route needs
      sample_data.py      the sample records
      routes/             organizations, contacts, deals, activities, dashboard, search
  data/                   SQLite databases and their backups, git-ignored
  tests/
frontend/src/
  main.tsx, App.tsx       startup, navigation, routes
  shared/                 table, delete dialog, picker, API client, formatting, sign-in, menu, theme, styles
  crm/                    data hooks, types, stages
    organizations/  contacts/  deals/  activities/  pipeline/  dashboard/  search/
  copilot/                the panel, its messages and tool lines, confirm cards
e2e/                      browser tests, and the stand-in for Supabase
```

Code is grouped by business area, and the CRM is the first. A later area, such as invoicing, adds one folder in `backend/app/` and one in `frontend/src/`.

- `db.py`, `auth.py` and `shared/` never import from an area. `main.py`, `seed.py`, the migrations and `App.tsx` are where areas are joined together.
- A later area may use the CRM. The CRM never imports from a later area. The Copilot is such an area, and uses the CRM only through its API: it calls the app's routes in the same process with the person's token, and imports none of the CRM's tables, queries or rules, only its request types from `schemas.py` ([copilot.md](copilot.md)).
- The backend is installed as a package, so the app, `seed` and the tests all import it as `app`, with no path settings.
- No service or repository layers, and no plug-in system.

## Data

- The data is in Postgres on Supabase, through SQLAlchemy Core. The tests and `dev:test` use SQLite. The same code and migrations serve both.
- The database comes from `DATABASE_URL` ([setup.md](setup.md)).
- Foreign keys restrict deletes. SQLite leaves them off by default, so turn them on for each connection with `setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)`, which needs no raw SQL.
- `happened_at` is stored in UTC and shown in local time. `close_date` and `follow_up_date` are plain dates.
- Constraints and indexes get predictable names from one naming rule on the shared table registry, so migrations can change them.
- Tables change only through migrations. They only add, and what they add can be left empty, so the previous version of the app keeps working on the same database.

## Rules

All rules live in the backend and each save runs in one transaction. Saves happen one at a time across every running copy of the app, so a rule that has been checked can't be broken by another save before this one finishes. On Postgres each save first takes a lock that they all share.

"Today" comes from one function in `crm/rules.py`, using the time zone the browser sends with each request in `X-Time-Zone`, such as `Europe/London`. If it is missing, or isn't a time zone the app knows, the date is UTC's and nothing is logged. Chrome still sends some old names, such as `Asia/Calcutta` for India and `Europe/Kiev`, which a computer's own time zone data may lack. The `tzdata` package comes with the app on every system, so those names work.

## API errors

Errors: 401 without a valid sign-in, 404 for a missing record, 422 for invalid input, 409 when a rule blocks the change (linked records, a contact's organization, reopening a deal whose contact has moved, editing a stage entry), and 503 when the database or Supabase can't be reached. A 409 or a 503 carries a plain sentence, which the app shows as it is when it refuses a save. A page that fails to load says "Couldn't load …" instead ([records.md](records.md)). The Copilot's own failures, once its stream has started, are events in the stream, not status codes ([copilot.md](copilot.md#api)). Text that Postgres can't hold (a NUL character) is invalid input.

## Backend

| Job              | Library                                    |
| ---------------- | ------------------------------------------ |
| Web and API      | FastAPI                                    |
| Data             | SQLAlchemy Core                            |
| Postgres driver  | psycopg                                    |
| Migrations       | Alembic                                    |
| Checking tokens  | PyJWT, with `cryptography`                 |
| Time zones       | `zoneinfo`, with `tzdata`                  |
| Asking OpenRouter, and calling the app's own routes | `httpx2`, already a test library |

## Frontend

| Job                              | Library               |
| -------------------------------- | --------------------- |
| Routing                          | React Router          |
| Loading and saving data          | TanStack Query        |
| Sign-in                          | Supabase's JS client  |
| Tables                           | TanStack Table        |
| Charts and funnel                | Recharts              |
| Board                            | `@hello-pangea/dnd`   |
| Dialogs, selects, menus, toasts  | Base UI               |
| Forms                            | React Hook Form       |
| Icons                            | Lucide                |
| Fonts, bundled with the app      | Fontsource packages   |

- Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a "not found" page. Signed out, each shows the sign-in screen.
- The API client adds the token and the time zone to every request. The Copilot's chat is a streamed `POST` read line by line, so it uses the client's headers and not its JSON helpers.
- The Copilot panel's conversation is held in a React context at the top of the app, so it outlives page changes and goes when the page reloads or the person signs out.
- After any save, refetch all active queries. The data is small and every screen stays correct.
- API types are written by hand in one file, `crm/types.ts`.

## Choices beyond the requirements

- On your own computer the servers listen on this computer only, and the API answers only to the names `localhost` and `127.0.0.1`. The development web server serves the frontend and its libraries, nothing else from the repo. Web pages from other addresses can't read or change the data.

## Known limitations

- **Several libraries have recent major versions** (TanStack Table 9, React Router 8, TypeScript 7, Vite 8, Vitest 5), and Supabase has recently changed its keys and defaults. Build from current documentation, since a coding agent may remember older APIs.
