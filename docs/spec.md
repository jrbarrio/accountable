# Spec: Accountable

Accountable as it stands today: the problem it solves, what it does and how it is built, on the stack in `docs/TECH_STACK.md`. This file and the area files in `docs/specs/` together are the description of the product and the authority for what it is. Each change updates the files it affects so they describe the product once the change has merged, and keeps its own intent and plan in `docs/changes/<branch name>/`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections (Dashboard, Organizations, Contacts, Deals and Pipeline) over four kinds of record: organizations, contacts, deals and activities. The Dashboard shows how sales are going at a glance. The other sections are where records are found, changed and followed up.

The user is one salesperson at a B2B services business, using Accountable on their own computer every day. The rest of the sales team joins later. No other systems are involved yet.

## How it is built

The browser loads the React app from Vite on port 5173. Vite passes `/api` to FastAPI on port 8000, which reads and writes a SQLite file.

## Areas

The detail is in one file for each area. Each lists its requirements (R numbers), the choices made where the requirements leave a decision open, and its known limitations.

| File | Covers | Requirements |
| ---- | ------ | ------------ |
| [organizations.md](specs/organizations.md) | Organization fields, data and API | R11 |
| [contacts.md](specs/contacts.md) | Contact fields, status and changing organization | R10, R12, R15 |
| [deals.md](specs/deals.md) | Deals, their main contact, stages, calculations and the deal form | R13, R14, R19–R24 |
| [pipeline.md](specs/pipeline.md) | The board, dragging, order and totals | R25–R28 |
| [activities.md](specs/activities.md) | Notes, calls, emails, follow-ups and timelines | R29–R32 |
| [dashboard.md](specs/dashboard.md) | Headline figures, charts, funnel and its layout | R33–R38 |
| [records.md](specs/records.md) | What the sections share: tables, record pages, forms, messages and deleting | R7–R9, R16–R18 |
| [design.md](specs/design.md) | Look and feel, navigation, light and dark mode | |
| [architecture.md](specs/architecture.md) | Code layout, shared data, rule and API conventions, frontend libraries and routes | |
| [setup.md](specs/setup.md) | Setup, commands, backups and sample data | R39–R41 |
| [testing.md](specs/testing.md) | What is tested and how, and CI | |

## Requirements for the whole product

- **R1** Five sections, reachable from every screen: Dashboard (the landing page), Organizations, Contacts, Deals, Pipeline.
- **R2** Every organization, contact and deal has its own page with its own address.
- **R3** Light and dark mode, for screens 1280×720 and larger, following the brand. Light is the default. A toggle on every screen switches between them, and the browser remembers the choice.
- **R4** Every change is saved at once and is still there after a refresh or restart.
- **R5** After setup, no internet connection is needed.
- **R6** With 500 contacts and 500 deals, tables and the board appear within 2 seconds, search responds while typing and dragging stays smooth.

## Choices beyond the requirements

- "Quick" with 500 contacts and deals means on screen within 2 seconds.

## Not in the product

Sign-in, user accounts or several users. A layout for phones. Following the device's light or dark setting. AI features. Email, calendar or phone integrations. Currencies other than US dollars. Reports beyond the dashboard. Tags or custom fields. Changing the pipeline stages. Importing or exporting data.

Sign-in, several people sharing the same data with a record of who did what, and making Accountable available beyond the computer it runs on are for later changes.
