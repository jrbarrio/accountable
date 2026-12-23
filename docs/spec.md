# Spec: Accountable

Accountable as it stands today: the problem it solves, what it does and how it is built, on the stack in `docs/TECH_STACK.md`. This file and the area files in `docs/specs/` together are the description of the product and the authority for what it is. Each change updates the files it affects so they describe the product once the change has merged, and keeps its own intent and plan in `docs/changes/<branch name>/`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. The whole team needs the same answers, and to find any record quickly.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small team shares on the web. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections (Dashboard, Organizations, Contacts, Deals and Pipeline) over four kinds of record: organizations, contacts, deals and activities. The Dashboard shows how sales are going at a glance. The other sections are where records are found, changed and followed up. A search box in the top bar finds any organization, contact or deal, a Copilot button opens a panel beside the page where you ask questions and give instructions in plain English, and a menu under your initials holds the theme and signing out.

The users are a small sales team at a B2B services business, using Accountable every day. Everyone signs in, works on the same records and can do everything, and each record shows who added it. Supabase holds the data and the sign-ins, and Render runs the app. The Copilot also uses OpenRouter, for its language model. No other systems are involved yet.

## How it is built

One FastAPI service serves the built React app and its JSON API, and keeps the data in Postgres on Supabase. The browser signs in with Supabase Auth and sends its token with every API request. The Copilot's panel talks to the same API, where FastAPI asks a language model on OpenRouter and lets it call the API's routes as the signed-in person. In development, Vite serves the app on port 5173 and passes `/api` to FastAPI on port 8000.

## Areas

The detail is in one file for each area. Each lists its requirements (R numbers), the choices made where the requirements leave a decision open, and its known limitations.

| File | Covers | Requirements |
| ---- | ------ | ------------ |
| [sign-in.md](specs/sign-in.md) | Sign-in, the user menu, people's names and who added what | R42–R46 |
| [search.md](specs/search.md) | The search box in the top bar | R47 |
| [copilot.md](specs/copilot.md) | The Copilot panel, its tools, confirming changes, untrusted text and its failures | R52–R57 |
| [organizations.md](specs/organizations.md) | Organization fields, data and API | R11 |
| [contacts.md](specs/contacts.md) | Contact fields, status and changing organization | R10, R12, R15 |
| [deals.md](specs/deals.md) | Deals, their main contact, stages, calculations and the deal form | R13, R14, R19–R24 |
| [pipeline.md](specs/pipeline.md) | The board, dragging, order and totals | R25–R28 |
| [activities.md](specs/activities.md) | Notes, calls, emails, follow-ups and timelines | R29–R32 |
| [dashboard.md](specs/dashboard.md) | Headline figures, charts, funnel and its layout | R33–R38 |
| [records.md](specs/records.md) | What the sections share: tables, record pages, forms, messages and deleting | R7–R9, R16–R18 |
| [design.md](specs/design.md) | Look and feel, navigation and themes | |
| [architecture.md](specs/architecture.md) | Code layout, shared data, rule and API conventions, libraries and routes | |
| [setup.md](specs/setup.md) | Supabase project, settings, commands, start-up, backups and sample data | R39–R41 |
| [deployment.md](specs/deployment.md) | The Render service | R49–R51 |
| [testing.md](specs/testing.md) | What is tested and how, and CI | |

## Requirements for the whole product

- **R1** Five sections, reachable from every screen once signed in: Dashboard (the landing page), Organizations, Contacts, Deals, Pipeline.
- **R2** Every organization, contact and deal has its own page with its own address.
- **R3** Light, dark or system theme, for screens 1280×720 and larger, following the brand. Light is the default, and System follows the device's setting. The theme is chosen from the menu under your initials, and the browser remembers it.
- **R4** Everyone works on the same data. Every change is saved at once and is still there after a refresh or restart.
- **R5** Accountable needs an internet connection, for Supabase, and for OpenRouter if the Copilot is used. The tests run without one.
- **R6** With 500 contacts and 500 deals, tables and the board appear within 2 seconds, search responds while typing and dragging stays smooth.
- **R48** "Today" is the date where the person is: the browser sends its time zone, and the backend works the date out from it. This covers Today, Overdue, Late, Won this month and dates that can't be in the future.

## Choices beyond the requirements

- "Quick" with 500 contacts and deals means on screen within 2 seconds, measured on one computer against the test database. Once deployed, the network and a sleeping server add to it.

## Not in the product

Signing up, resetting or changing a password, and signing in with Google or a magic link. Roles and permissions. A layout for phones. AI features other than the Copilot. The Copilot deleting records, creating or editing organizations, contacts or deals, changing users, or keeping conversations. Email, calendar or phone integrations. Currencies other than US dollars. Reports beyond the dashboard. Tags or custom fields. Changing the pipeline stages. Importing or exporting data, including moving the data in a local SQLite file to Supabase.
