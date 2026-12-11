# Architecture

Part of [the spec](../spec.md). Each area's own tables, rules and endpoints are in its area file.

## Code layout

```
package.json              npm scripts, workspaces: ["frontend"]
pyproject.toml, uv.lock   installs backend/app as a package
backend/
  app/
    main.py               builds the app, adds each area's routes
    db.py                 connection, shared table registry, backup
    seed.py               fills a new database, and npm run seed
    crm/
      tables.py           tables (SQLAlchemy Core)
      schemas.py          request and response models (Pydantic)
      rules.py            stage moves, calculations, today's date
      queries.py          reads that more than one route needs
      sample_data.py      the sample records
      routes/             organizations, contacts, deals, activities, dashboard
  data/accountable.db     git-ignored
  tests/
frontend/src/
  main.tsx, App.tsx       startup, navigation, routes
  shared/                 table, delete dialog, picker, API client, formatting, mode toggle, styles
  crm/                    data hooks, types, stages
    organizations/  contacts/  deals/  activities/  pipeline/  dashboard/
e2e/
```

Code is grouped by business area, and the CRM is the first. A later area, such as invoicing, adds one folder in `backend/app/` and one in `frontend/src/`.

- `db.py` and `shared/` never import from an area. `main.py`, `seed.py` and `App.tsx` are where areas are joined together.
- A later area may use the CRM. The CRM never imports from a later area.
- The backend is installed as a package, so the app, `seed` and the tests all import it as `app`, with no path settings.
- No service or repository layers, and no plug-in system.

## Data

- Foreign keys restrict deletes. SQLite leaves them off by default, so turn them on for each connection with `setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)`, which needs no raw SQL.
- `happened_at` is stored in UTC and shown in local time. `close_date` and `follow_up_date` are plain dates.
- Constraints and indexes get predictable names from one naming rule on the shared table registry, so a migration tool can change them later.
- The database path comes from `ACCOUNTABLE_DB`, defaulting to `backend/data/accountable.db`.

## Rules

All rules live in the backend and each save runs in one transaction. "Today" comes from one function in `crm/rules.py`, using the computer's local date.

## API errors

Errors: 404 for a missing record, 422 for invalid input, and 409 when a rule blocks the change (linked records, a contact's organization, reopening a deal whose contact has moved, editing a stage entry). A 409 carries a plain sentence that the app shows as it is.

## Frontend

| Job                           | Library               |
| ----------------------------- | --------------------- |
| Routing                       | React Router          |
| Loading and saving data       | TanStack Query        |
| Tables                        | TanStack Table        |
| Charts and funnel             | Recharts              |
| Board                         | `@hello-pangea/dnd`   |
| Dialogs, selects, toasts      | Base UI               |
| Forms                         | React Hook Form       |
| Icons                         | Lucide                |
| Fonts, bundled for offline use | Fontsource packages |

- Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a "not found" page.
- After any save, refetch all active queries. The data is small and every screen stays correct.
- API types are written by hand in one file, `crm/types.ts`.

## Choices beyond the requirements

- Both servers listen on this computer only, since there is no sign-in, and the API answers only to the names `localhost` and `127.0.0.1`. The web server serves the frontend and its libraries, nothing else from the repo. Web pages from other addresses can't read or change the data.

## Known limitations

- **Several libraries have recent major versions** (TanStack Table 9, React Router 8, TypeScript 7, Vite 8, Vitest 5). Build from their current documentation, since a coding agent may remember older APIs.
