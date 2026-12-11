# Spec: Accountable

Accountable as it stands today: the problem it solves, what it does and how it is built, on the stack in `docs/TECH_STACK.md`. This is the description of the product and the authority for what it is. Each change updates it so it describes the product once the change has merged, and keeps its own intent and plan in `docs/changes/<branch name>/`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections (Dashboard, Organizations, Contacts, Deals and Pipeline) over four kinds of record: organizations, contacts, deals and activities. The Dashboard shows how sales are going at a glance. The other sections are where records are found, changed and followed up.

The user is one salesperson at a B2B services business, using Accountable on their own computer every day. The rest of the sales team joins later. No other systems are involved yet.

## Known limitations

### Behaviour

1. **Deleting takes many steps.** A deal with history needs every entry deleted first, and an organization needs everything under it cleared. The "can't delete" dialog lists the linked records so they are easy to reach. Alternative: delete activities along with their contact or deal.
2. **A deal's history follows its main contact.** If the contact is changed, earlier calls on that deal appear on the new person's timeline.

### Brand

3. **Some brand colors are hard to read.** White text is 3.96:1 on Cerulean and 3.62:1 on Raspberry (the usual minimum is 4.5:1). Marigold and Coral are hard to tell apart side by side. In light mode, links and overdue dates are 4.21:1 on the raspberry tint, and Sea Green, Marigold and Coral are under 3:1 as chart marks on white. In dark mode, Won (Sea Mist) and Lost (grey) look alike. Accountable keeps the brand and labels every colored mark in words.

### Technical

4. **Real data is fragile.** It is one SQLite file with no export, and `npm run seed` replaces it, so `seed` saves a dated backup first. There is also no migration tool, so one is needed before the database layout changes under real data.
5. **The drag-and-drop library is quiet.** `@hello-pangea/dnd` has had no release since early 2025 and its original maintainer has stepped back. It is still the best fit for an ordered board with keyboard support. The fallback is `dnd-kit`.
6. **Several libraries have recent major versions** (TanStack Table 9, React Router 8, TypeScript 7, Vite 8, Vitest 5). Build from their current documentation, since a coding agent may remember older APIs.
7. **Won and Lost columns grow without limit.** The board shows every card. It is tested with 500 deals.

### Look (mockup C)

8. **It shows less at once.** At 1280×720 a board column shows two whole cards (three at 1440×900), and the dashboard's figures and revenue chart run off the first screen.
9. **The deals-won chart looks flat.** The sample data has 16 won deals over 12 months, so most bars are 1.

## Choices beyond the requirements

Decisions the requirements below leave open.

- Deal values are whole dollars. Every deal has a close date.
- A Won or Lost deal's close date, and the time an activity happened, can't be in the future.
- Stage entries can be deleted but not edited. Activities can't be moved to another contact or deal.
- A lost deal counts in the funnel up to its last open stage, so a deal moved from Won to Lost no longer counts as won.
- A deal created as Lost counts in the funnel at New only.
- A Won or Lost deal whose contact has moved can't be reopened until it has a contact at its organization.
- An organization or contact added from inside the deal form is kept even if the deal is cancelled.
- Expected revenue is rounded to whole dollars for each deal, then added up, so totals always agree.
- A follow-up due today is "Today", not overdue.
- Dashboard charts cover the last 12 months, including the current one.
- "Quick" with 500 contacts and deals means on screen within 2 seconds.
- The serif accent font is used for the dashboard's opening sentence, in place of a tagline.
- Both servers listen on this computer only, since there is no sign-in, and the API answers only to the names `localhost` and `127.0.0.1`. The web server serves the frontend and its libraries, nothing else from the repo. Web pages from other addresses can't read or change the data.
- Names and other short fields hold up to 200 characters, notes and activity descriptions up to 5,000, a deal's value is at most $1,000,000,000,000, and no date is before 1900. The form says so beside the field.
- Giving a follow-up a new date marks it not done.
- The light or dark choice belongs to one address in one browser, not to the data, so `npm run seed` and restoring a backup leave it alone. A tab that is already open keeps its mode until it is reloaded. If the browser blocks storage, the app starts light, and a switch lasts until a reload.

## Requirements

### General

- **R1** Five sections, reachable from every screen: Dashboard (the landing page), Organizations, Contacts, Deals, Pipeline.
- **R2** Every organization, contact and deal has its own page with its own address.
- **R3** Light and dark mode, for screens 1280×720 and larger, following the brand. Light is the default. A toggle on every screen switches between them, and the browser remembers the choice.
- **R4** Every change is saved at once and is still there after a refresh or restart.
- **R5** After setup, no internet connection is needed.
- **R6** With 500 contacts and 500 deals, tables and the board appear within 2 seconds, search responds while typing and dragging stays smooth.

### Tables

- **R7** Organizations, Contacts and Deals each have a table with a search box that matches any text in the row, ignoring case.
- **R8** Clicking a heading sorts by it, and clicking again reverses. Stages sort in pipeline order and statuses as lead, qualified, customer.
- **R9** Each table has a button to add a record, and edit and delete on each row.
- **R10** Contacts can be filtered by status.

### Records

- **R11** Organization: name (required), website, industry, notes.
- **R12** Contact: name, organization and status (all required), email, phone, job title.
- **R13** Deal: name, organization, main contact, stage, value in US dollars, probability and close date (all required). A new organization or contact can be added from inside the deal form.
- **R14** An open deal's main contact belongs to the deal's organization. Won and Lost deals keep their contact if that person later moves.
- **R15** A contact can't change organization while they are the main contact on any open deal.
- **R16** An organization's page shows its contacts and deals. A contact's page shows the organization, deals and timeline. A deal's page shows its details, organization, contact and timeline.

### Deleting

- **R17** Every delete asks first.
- **R18** A delete is refused while records are linked, and the message says what they are.

| Record       | Can't be deleted while it has |
| ------------ | ----------------------------- |
| Organization | contacts or deals             |
| Contact      | deals or activities           |
| Deal         | activities                    |

### Stages

- **R19** Stages, in order, with usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **R20** A deal takes its new stage's probability when it moves. A probability set by hand stays until the stage changes.
- **R21** Moving to Won or Lost sets the close date to today, which can then be edited, though not to a future date. Moving back to an open stage restores the expected date.
- **R22** Winning a deal makes its main contact a customer. Moving it back leaves the status alone.
- **R23** Each change of stage adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline and recent activity.
- **R24** An open deal whose close date has passed is late, and stands out in tables and on the board.

### Pipeline

- **R25** One column for each stage, with the deals as cards.
- **R26** Dragging a card to another column changes the stage, and dragging within a column changes its place. A card can be dropped anywhere in a column and stays there.
- **R27** A deal can be added straight into a column, at that stage.
- **R28** The board shows the total value and expected revenue of open deals and each stage's share of that value, and each column shows its own totals. They change as soon as a card moves.

### Activities and follow-ups

- **R29** A note, call or email can be logged on a contact or deal, with a description, when it happened (not in the future) and an optional follow-up date.
- **R30** Timelines are newest first. A contact's timeline includes entries from their deals, labelled with the deal.
- **R31** Activities can be edited and deleted. Stage entries can only be deleted.
- **R32** A follow-up stays on the dashboard, as overdue, today or upcoming, until marked done. It can be marked not done again.

### Dashboard

- **R33** Headline figures: open pipeline, expected revenue, won this month, won in the last 12 months.
- **R34** Revenue won by month (line chart) and deals won by month (bar chart).
- **R35** A visual of the open pipeline by stage.
- **R36** A sales funnel from New to Won: a deal counts at every stage up to its current one, a lost deal up to the stage it was lost from.
- **R37** The 10 most recent activities, and every follow-up not yet done.
- **R38** All figures match the data and update without a reload.

### Setup and data

- **R39** One-time setup is installing Node.js and uv, then `npm install`. After that, `npm run dev` starts everything on Mac, Linux and Windows.
- **R40** A new database is filled with sample data. `npm run seed` resets to it, after saving a new dated backup of the current data. No backup is ever overwritten.
- **R41** `npm test` runs all tests without touching real data.

### Not in the product

Sign-in, user accounts or several users. A layout for phones. Following the device's light or dark setting. AI features. Email, calendar or phone integrations. Currencies other than US dollars. Reports beyond the dashboard. Tags or custom fields. Changing the pipeline stages. Importing or exporting data.

Sign-in, several people sharing the same data with a record of who did what, and making Accountable available beyond the computer it runs on are for later changes.

## Design

### Architecture

The browser loads the React app from Vite on port 5173. Vite passes `/api` to FastAPI on port 8000, which reads and writes a SQLite file.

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

### Data

| Table           | Columns                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organizations` | `id`, `name`, `website`, `industry`, `notes`                                                                                                                    |
| `contacts`      | `id`, `organization_id`, `name`, `email`, `phone`, `job_title`, `status` (lead, qualified, customer)                                                            |
| `deals`         | `id`, `organization_id`, `contact_id`, `name`, `stage`, `value` (integer), `probability` (0 to 100), `close_date`, `previous_close_date`, `last_open_stage`, `position` |
| `activities`    | `id`, `contact_id` or `deal_id` (exactly one), `type` (note, call, email, stage), `description`, `happened_at`, `follow_up_date`, `done`                        |

- Foreign keys restrict deletes. SQLite leaves them off by default, so turn them on for each connection with `setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)`, which needs no raw SQL.
- `happened_at` is stored in UTC and shown in local time. `close_date` and `follow_up_date` are plain dates.
- Constraints and indexes get predictable names from one naming rule on the shared table registry, so a migration tool can change them later.
- The database path comes from `ACCOUNTABLE_DB`, defaulting to `backend/data/accountable.db`.
- Sample data is added only when the database has no tables, so an emptied database stays empty.

`previous_close_date` and `last_open_stage` hold what the timeline can't be trusted for, since its entries can be deleted.

### Rules

All rules live in the backend and each save runs in one transaction. "Today" comes from one function in `crm/rules.py`, using the computer's local date.

**Contact and organization:** the main contact must work at the deal's organization when a deal is created, when either one is changed, and whenever the deal is open. So a Won or Lost deal whose contact has since moved can still be edited, but reopening it is refused until it has a contact at the organization.

**Changing stage** (by dragging or from the edit form):

1. `probability` is the value sent with the change, or else the new stage's usual one.
2. Moving to Won or Lost: if the old stage was open, copy `close_date` to `previous_close_date`. Set `close_date` to the date sent, or else today.
3. Moving from Won or Lost to an open stage: set `close_date` to the date sent, or else `previous_close_date`, or else leave it. Clear `previous_close_date`.
4. Moving to an open stage sets `last_open_stage` to it.
5. Moving to Won sets the main contact's status to customer.
6. Add a `stage` activity.

**Creating a deal:** `last_open_stage` is its stage, or New if created as Won or Lost. A deal created as Won also makes the contact a customer. No stage entry is added.

**Order on the board:** a drag saves the exact place and renumbers `position` in the affected columns. New deals, and deals whose stage is changed in a form, go to the top.

**Calculations:**

- Expected revenue of a deal: `value × probability / 100`, rounded half up.
- Late: stage is open and `close_date` is before today.
- Funnel: Won deals reach Won, open deals reach their stage, lost deals reach `last_open_stage`. Each funnel stage is the total value of deals that reach it or further.
- Won by month: Won deals grouped by the month of `close_date`.

### API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET, POST /api/organizations`        | List (with contact count, open deals and open value), add        |
| `GET, PUT, DELETE /api/organizations/{id}` | Detail with contacts and deals, edit, delete                 |
| `GET, POST /api/contacts`             | List (with organization name), add                               |
| `GET, PUT, DELETE /api/contacts/{id}` | Detail with deals and timeline, edit, delete                     |
| `GET, POST /api/deals`                | List in board order (with names, `is_late`, expected revenue), add |
| `GET, PUT, DELETE /api/deals/{id}`    | Detail with timeline, edit, delete                               |
| `POST /api/deals/{id}/move`           | `{stage, position}` from the board                               |
| `POST /api/activities`                | Log an activity                                                  |
| `PUT, DELETE /api/activities/{id}`    | Edit, delete                                                     |
| `PUT /api/activities/{id}/done`       | `{done}`                                                         |
| `GET /api/dashboard`                  | Every dashboard figure in one response                           |

In `PUT /api/deals/{id}`, `probability` and `close_date` are optional: left out, the stage rules apply, or the saved value is kept if the stage is the same. Deals are returned with `previous_close_date`, so the form can show the date that reopening restores.

Errors: 404 for a missing record, 422 for invalid input, and 409 when a rule blocks the change (linked records, a contact's organization, reopening a deal whose contact has moved, editing a stage entry). A 409 carries a plain sentence that the app shows as it is.

### Frontend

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

- Styling is CSS Modules. Every color is a CSS custom property in `shared/styles/tokens.css`, with a value for each mode, so components name no colors of their own.
- The chosen mode is saved in the browser's `localStorage` and applied before the page is first drawn, so a reload in dark mode doesn't flash light.
- Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a "not found" page.
- After any save, refetch all active queries. The data is small and every screen stays correct.
- A board drop updates the screen immediately. If the save fails, the card goes back and a message says so.
- API types are written by hand in one file, `crm/types.ts`.

### Look and feel

The brand skill (`.claude/skills/brand/SKILL.md`) takes priority over anything here. The colors here are for light mode, and [Dark mode](#dark-mode) lists what changes.

| Color                | Used for                                                   |
| -------------------- | ---------------------------------------------------------- |
| Sea Green `#06D6A0`  | Main buttons (Midnight text), New, bar chart               |
| Marigold `#FFC145`   | Qualified, "Today" follow-ups                              |
| Coral `#F78C6B`      | Proposal                                                   |
| Cerulean `#118AB2`   | Negotiation, line chart                                    |
| Raspberry `#EF476F`  | "Late" and "Overdue" badges, delete buttons                |
| Midnight `#073B4C`   | Text, current section in the navigation, Won               |
| Grey `#9CB1B7`       | Lost                                                       |
| `#F0F4F5`, white     | Page background, panels and cards                          |

- Shades derived for readable text: muted `#456C79`, green `#047E5E`, marigold `#8C6A26`, links `#0F789B`, raspberry `#C63B5C`.
- Tints: raspberry `#FDE5EB` for late deals and overdue follow-ups, marigold `#FFF6E5` for follow-ups due today.
- **Instrument Sans** for headings and text (14px body, 20px panel titles, 28px page titles). **JetBrains Mono** for money, numbers and dates. **Instrument Serif** in one place, the dashboard's opening sentence.
- Panels have 16px corners and no outline. Controls have 8px corners, badges are pills. Spacing steps in 8px. No gradients, and no single-edge borders on panels or the page top.
- Color is never the only signal: stages show their name, late deals say "Late".
- White text on Cerulean or Raspberry is at least 14px semibold.
- Motion answers actions (dragging, opening a dialog). Charts draw once. Reduced-motion settings are respected.
- Keyboard focus is visible and icon buttons have text labels.
- Copy is plain business English with short labels and no exclamation marks.
- Money reads `$12,500`, shortened on chart axes and funnel labels (`$20K`, `$1.54M`). Dates read `Dec 8, 2026`.

The navigation sits across the top on the page background: the name "Accountable", then the five sections, the current one in a Midnight pill with white text. This leaves the full width for the board. At the far right, an icon button switches mode: a moon labelled "Switch to dark mode", or in dark mode a sun labelled "Switch to light mode".

The dashboard and pipeline follow mockup C (`docs/mockups/c-dashboard.html` and `c-pipeline.html`, with screenshots beside them). The mockups show the look only, in light mode. Where they differ from this spec, the spec wins.

### Dark mode

The layout, type and brand colors are the same as in light mode. These change:

| What                                                                      | Light                | Dark                       |
| ------------------------------------------------------------------------- | -------------------- | -------------------------- |
| Page background, and its color where used inside a panel                  | `#F0F4F5`            | `#04232E`                  |
| Panels, board columns, dialogs and menus                                  | white                | black                      |
| Text                                                                      | Midnight             | Sea Mist `#CDD8DB`         |
| Midnight fills, such as Won, the current section, selected buttons, toasts | Midnight, white text | Sea Mist, Midnight text    |
| Muted text                                                                | `#456C79`            | `#8FA9B1`                  |
| Links                                                                     | `#0F789B`            | `#4FB8DA`                  |
| Raspberry text                                                            | `#C63B5C`            | `#FF7896`                  |
| Raspberry tint                                                            | `#FDE5EB`            | `#3A101C`                  |
| Marigold tint                                                             | `#FFF6E5`            | `#33260A`                  |
| Grid lines, hover fills and the Lead badge                                | `#E3EAEC`            | `#14323D`                  |
| Table row stripes                                                         | `#F7F9FA`            | `#08171D`                  |
| Where a dragged card can drop                                             | `#DCF8F0`            | `#05352A`                  |
| Edge round what floats above the page                                     | none                 | `#1E4653`                  |

- Text on Sea Green, Marigold, Coral and Lost's grey stays Midnight, and text on Cerulean and Raspberry stays white. The Lead badge's fill turns dark, so its text follows the mode.
- The chart library's own greys, on the money labels and round a hovered bar, become the muted text and grid colors.
- All dark mode text is at least 4.5:1, except white on Cerulean and Raspberry.
- Charts, dialogs, menus, messages, date boxes, checkboxes and scrollbars all follow the mode. The calendar that drops from a date box is Chrome's own, and takes the computer's light or dark setting rather than the app's.
- Shadows don't show on black, so dialogs, menus, chart tooltips and a dragged card have a faint 1px edge.

### Dashboard

```
Accountable   (Dashboard)  Organizations  Contacts  Deals  Pipeline       (mode)

              3 follow-ups are overdue and 2 are due today.

+------------------------+------------------------+------------------------+
| Overdue              3 | Today                2 | Upcoming             6 |
| [ ] Send quote   Dec 1 | [ ] Confirm      Dec 8 | [ ] Walk through Dec 9 |
+------------------------+------------------------+------------------------+
+--------------------+---------------------------------------------------+
| Open pipeline      | Revenue won by month (line)                       |
| Expected revenue   |                                                   |
| Won this month     |                                                   |
| Won, 12 months     |                                                   |
+--------------------+---------------------------------------------------+
+------------------------------------------------------------------------+
| Open pipeline by stage                                                 |
| [ New | Qualified |      Proposal      |      Negotiation      ]       |
+------------------------------------------------------------------------+
+----------------------+ +----------------------+ +----------------------+
| Deals won by month   | | Sales funnel         | | Recent activity      |
+----------------------+ +----------------------+ +----------------------+
```

- The opening sentence is large, centred and says what needs chasing. With nothing overdue or due: "Nothing is due today."
- Follow-ups come first, in three columns tinted raspberry, marigold and grey. Each has a done checkbox and a link to its contact or deal, which opens with the activity box focused. A long column scrolls, and an empty one says so.
- The four figures stack beside the revenue chart, with expected revenue the largest.
- The pipeline visual is one bar split by stage value, with gaps between parts. Each part shows its stage, deal count, value and expected revenue. A part is never narrower than its text, so a very small stage is drawn larger than its share.
- Line and bar charts are separate, each with one axis, hover details and the current month marked "to date". The line has a flat faint fill and is dashed into the current month. The bars show their counts.
- The funnel is a tapered shape, with each stage's value and share of New beside it.
- Each chart has a hidden data table for screen readers.

### Tables

All three share one component: search, filter (contacts only), "Add" button, record count, sortable headings, row actions. Clicking a row opens the record. Search, filter and sort live in the address, so Back returns to the same view. All rows are shown, with the headings fixed while scrolling.

| Table         | Columns                                                            | First sorted by |
| ------------- | ------------------------------------------------------------------ | --------------- |
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value          | Name            |
| Contacts      | Name, Organization, Job title, Email, Phone, Status                | Name            |
| Deals         | Name, Organization, Contact, Stage, Value, Probability, Close date | Close date      |

A late deal's row is tinted raspberry and carries a "Late" badge.

### Pipeline

```
Pipeline                     Where the open value sits
Open deals   Expected        [ New 15% | Qualified 19% | Proposal 34% | Negotiation 32% ]
$777,000     $369,125

+---------------------+ +---------------------+
| (New)             6 | | (Qualified)       5 |   Proposal, Negotiation, Won, Lost
| $113,000            | | $147,500            |
| $11,300 expected    | | $36,875 expected    |
| Add deal            | | Add deal            |
|  $28,000            | |  $42,000            |
|  Booking redesign   | |  Route study        |
|  Slate & Pine       | |  Kestrel Freight    |
|  [==        ]   10% | |  [=====     ]   25% |
|  Closes Jan 29      | |  Closes Jan 22      |
+---------------------+ +---------------------+
```

- The title and the two open totals sit beside a bar showing each open stage's share. It is built like the dashboard's bar, and is hidden when there are no open deals.
- Six equal columns, at least 180px wide. Each is a panel headed by the stage name in a pill of its color, the deal count, value, expected revenue and "Add deal".
- Each column's card list scrolls up and down. The board itself must not be a scroll area, because the drag library allows only one level. On a narrow window the whole page scrolls sideways.
- A card is a tile in the page color showing value, name, organization, a probability bar in the stage color with its percentage, and close date. A late card is tinted raspberry with a "Late" badge.
- Clicking a card opens the deal. With the keyboard, Space lifts a card, arrows move it and Space drops it.
- Memoize each column's card list, as the library advises for long lists.

### Record pages

```
Jane Okafor  (Customer)                                    [Edit] [Delete]
Operations director at Northwind Logistics

+------------------+  +-------------------------------------------------+
| Details          |  | (Call)  Note  Email                             |
+------------------+  | [ What happened?                              ] |
| Deals            |  | When [now]   Follow up [Tomorrow] [date]        |
|                  |  |                                      [Log call] |
+------------------+  +-------------------------------------------------+
                      | Timeline                                        |
                      +-------------------------------------------------+
```

- A deal's page has the same layout, with value, probability, expected revenue, close date, organization and contact as its details.
- A contact's deals each show their organization, which may be one the person has since left.
- An organization's page shows its details, then its contacts and its deals, each with an "Add" button that fills in the organization.
- The activity box starts on Call with the time set to now, which keeps up with the clock until changed. Follow-up shortcuts are Tomorrow, In 3 days and Next week. Ctrl+Enter (Cmd+Enter on Mac) saves.
- Each timeline entry shows its type, description, time, deal (on contact pages), follow-up with a done checkbox, and edit and delete.

### Forms and messages

Add and edit open in a dialog, with errors shown beside each field.

- Organization and contact pickers can be searched. The deal's contact picker lists that organization's people. On a Won or Lost deal it also keeps a contact who has moved, shown as "Jane Okafor (now at Contoso)".
- In the deal form, the pickers offer "Add organization" and "Add contact" (once an organization is chosen). Each opens the usual form on top, with the typed name and the organization filled in. Saving it selects the new record. A new contact given another organization takes the deal there too.
- New contacts start as Lead. New deals start at New, closing in 30 days.
- Changing the stage in the deal form updates the probability and close date fields before saving. The date is labelled "Expected close" or "Closed".
- Confirm: "Delete Website rebuild? This can't be undone."
- Blocked: "Northwind Logistics can't be deleted yet. It has 3 contacts and 2 deals. Move or delete them first." The dialog lists them, with links, and delete buttons for activities.
- Organization change blocked: "Jane Okafor is the main contact on 2 open deals. Give those deals another contact first."
- Reopening blocked: "Jane Okafor no longer works at Northwind Logistics. Edit the deal and choose another contact to reopen it."
- Empty: "No deals yet. Add your first deal." or "No contacts match your search."
- Load failure: "Couldn't load deals. Check that Accountable is still running, then reload."

### Sample data

Written out by hand for a consulting and agency business, with invented companies, `.example` email addresses and 555 phone numbers. Dates are set relative to the day it is loaded, so it looks current.

- 12 organizations across several industries, and about 35 contacts at all three statuses.
- About 45 deals from $5,000 to $100,000: 16 won (at least one in each of the last 12 months), 7 lost from various stages, 22 open across the four stages, 4 of them late and the rest closing over the coming months.
- About 80 activities, including stage entries that agree with each deal. Follow-ups: 3 overdue, 2 due today, 6 upcoming.
- A few records with nothing linked, so deleting can be tried.

### Commands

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

### Testing

- **pytest:** stage rules, ordering, delete, organization-change and reopening blocks, calculations, dashboard figures, new-database seeding, dated backups, data surviving a restart.
- **Vitest:** formatting, board totals and optimistic moves, deal form defaults, the mode toggle, contrast between the dark mode colors, and that only `tokens.css` names a color.
- **Playwright:** the flows below in installed Chrome, on separate ports with a temporary database, never reusing a running app. Tests reset data with the seed code and fail on any console error.
- **CI:** GitHub Actions runs `npm run check:quick` on every push, so a failing check there marks the run as failed. It leaves out the Playwright tests, so a flow broken only in the browser passes CI. `npm run check` on your computer catches it.

| What                | Checked by                                                       |
| ------------------- | ---------------------------------------------------------------- |
| Start and land      | Playwright on a new database                                     |
| Manage records      | Playwright add, search, sort, edit, delete, blocked delete, and a deal with a new organization and contact |
| Filter and links    | Playwright                                                       |
| Pipeline            | Playwright mouse and keyboard drags with a refresh, pytest rules |
| Timelines           | Playwright and pytest                                            |
| Dashboard figures   | pytest figures, Playwright win a deal and add a follow-up        |
| Look                | Screenshots at 1280 and 1920 wide in both modes, light compared by eye with mockup C |
| Dark mode           | Playwright toggle, reload and first paint, dialogs, menus, messages, charts and a dragged card, and text contrast on every screen; screenshots of dashboard and pipeline |
| A normal week       | Walkthrough: from the dashboard, log a call and set a follow-up  |
| Final check         | Agent uses every section and action in a real browser, then a person gives the yes |

Also check once with 500 contacts and 500 deals (R6), and once with the network off (R5).
