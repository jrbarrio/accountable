# Testing

Part of [the spec](../spec.md).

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
