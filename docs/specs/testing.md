# Testing

Part of [the spec](../spec.md).

- **pytest:** stage rules, ordering, delete, organization-change and reopening blocks, calculations, dashboard figures, new-database seeding, dated backups, data surviving a restart. Every API route refusing without a valid token, who added and changed, "today" in other time zones, search, start-up and migrations, `seed` refusing, and serving the built frontend.
- **Vitest:** formatting, board totals and optimistic moves, deal form defaults, the sign-in screen, the menu and themes, names and initials, the search box, contrast between the dark mode colors, and that only `tokens.css` names a color.
- **Playwright:** the flows below in installed Chrome, against the built app served by FastAPI as on Render, on separate ports with a temporary SQLite database, never reusing a running app. Tests reset data with the seed code and fail on any console error.
- **Supabase is never touched.** Browser tests and `dev:test` use a stand-in that signs in made-up accounts and publishes the key their tokens are signed with. pytest signs its own tokens and has its own stand-in on a local port. All of them set their own settings, so `.env` makes no difference. The app itself has no switch that skips sign-in.
- **Settings for the test servers.** `FRONTEND_DIST` (see [setup.md](setup.md)) points the app at a build of the tests' own: Playwright builds into `e2e/tmp/dist`, and pytest uses an empty folder. `API_PORT` and `WEB_PORT` move the servers off `npm run dev`'s ports 8000 and 5173, and `VITE_CACHE_DIR` gives `dev:test` a Vite cache of its own. `STAND_IN_PORT` and `STAND_IN_ACCOUNTS` tell the Supabase stand-in, when Playwright starts it on its own, which port to use and which made-up accounts to sign in, as JSON. pytest sets `NO_PROXY` to `127.0.0.1`, which keeps the app's requests to its stand-in off any proxy the computer has set, and Vitest sets `TZ` to `America/Los_Angeles`, west of UTC, where reading a plain date as UTC would show the day before. The scripts and tests set them. They aren't for everyday use.
- **Speed:** every unit test, pytest and Vitest, runs in under a second on the development computer, because CI's is much slower.
- **CI:** GitHub Actions runs `npm run check:quick` on every push, so a failing check there marks the run as failed. It needs no secrets. It leaves out the Playwright tests, so a flow broken only in the browser passes CI. `npm run check` on your computer catches it.

| What              | Checked by                                                                                                 |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Start and land    | Playwright on a new database                                                                               |
| Sign-in           | Playwright every address signed out, signing in and out; pytest every API route                            |
| Who added it      | pytest, and Playwright with two people                                                                     |
| Search            | pytest matching, Playwright finds an organization, a contact and a deal                                    |
| Manage records    | Playwright add, search, sort, edit, delete, blocked delete, and a deal with a new organization and contact |
| Filter and links  | Playwright                                                                                                 |
| Pipeline          | Playwright mouse and keyboard drags with a refresh, pytest rules                                           |
| Timelines         | Playwright and pytest                                                                                      |
| Dashboard figures | pytest figures, Playwright win a deal and add a follow-up                                                  |
| Look              | Screenshots at 1280 and 1920 wide in both modes, light compared by eye with mockup C. Playwright fonts of money, dates and phone numbers on every screen, and the color of delete buttons |
| Themes            | Playwright choose from the menu, reload and first paint, System with the device set each way, dialogs, menus, messages, charts and a dragged card, and text contrast on every screen; screenshots of dashboard and pipeline |
| A normal week     | Walkthrough: from the dashboard, log a call and set a follow-up                                            |
| As Render runs it | By hand: build, `npm start`, sign in against Supabase, save a deal at the largest value, and check that the publishable key alone can't read a table or sign anyone up |
| Final check       | Agent uses every section and action in a real browser, then a person gives the yes                         |

Also check once with 500 contacts and 500 deals (R6), and run the tests once with the network off (R5).
