# Plan: dark mode

Builds `intent.md` as `docs/spec.md` now describes it. The dark values are in the spec's "Dark mode" section.

## Files that change

Nothing in `backend/` changes, and there are no new dependencies. Lucide already has the moon and sun icons.

New:

| File                                       | Holds                                              |
| ------------------------------------------ | -------------------------------------------------- |
| `frontend/src/shared/ModeToggle.tsx`       | The button, which switches the mode and saves it   |
| `frontend/src/shared/ModeToggle.test.tsx`  | Its unit tests                                     |
| `frontend/src/shared/styles/tokens.test.ts` | Contrast and "no stray colors" tests              |
| `e2e/dark-mode.spec.ts`                    | The end-to-end tests                               |
| `docs/changes/dark-mode/*.png`             | Dashboard and pipeline, light and dark             |

Changed, all under `frontend/` unless the path says otherwise:

| File                                          | Change                                                     |
| --------------------------------------------- | ---------------------------------------------------------- |
| `index.html`                                  | Script that applies the saved mode, links to the two base stylesheets |
| `src/main.tsx`                                | Drop those two stylesheet imports                          |
| `src/App.tsx`, `App.module.css`               | Toggle at the far right, current section colors            |
| `src/App.test.tsx`                            | Toggle on every screen                                     |
| `src/shared/styles/tokens.css`                | New tokens and the dark values                             |
| `src/shared/styles/base.css`                  | Text colors on buttons and badges                          |
| `src/shared/DataTable.module.css`             | Row stripe, search text                                    |
| `src/shared/Modal.module.css`                 | Backdrop, shadow, edge                                     |
| `src/shared/Picker.module.css`                | Shadow                                                     |
| `src/shared/toasts.module.css`                | Fill, text, hover, shadow                                  |
| `src/crm/stages.ts`                           | Won and Negotiation colors                                 |
| `src/crm/StageBadge.tsx`                      | Text color on the status badges                            |
| `src/crm/activities/Activities.module.css`    | Selected type and shortcut                                 |
| `src/crm/contacts/Contacts.module.css`        | Selected filter                                            |
| `src/crm/dashboard/Dashboard.module.css`      | Chart labels, tooltip shadow and edge                      |
| `src/crm/dashboard/RevenueChart.tsx`          | The dots' white ring becomes the panel color               |
| `src/crm/dashboard/Funnel.tsx`                | A comment that says the gap is white                       |
| `src/crm/pipeline/Pipeline.module.css`        | Card name, lifted card shadow                              |
| `e2e/layout.spec.ts`                          | Every screen in both modes                                 |
| `.claude/skills/brand/SKILL.md`               | Dark mode: Midnight fills become Sea Mist, floating layers get an edge |
| `docs/spec.md`                                | Testing section, and any value that changes on the way     |
| `docs/STATUS.md`                              | What was done                                              |

## Order of work

Each phase ends with `npm run check:quick` passing.

### 1. Record light mode as it is

Before touching any style, write a temporary spec in `e2e/tmp/` (git-ignored) that screenshots, at 1280 wide, every screen, each kind of dialog, an open picker, a chart tooltip and an error message. It uses Playwright's `toHaveScreenshot` with the tolerance at zero, and masks times that follow the clock.

Done when: the baseline screenshots exist and a second run matches them.

### 2. Move every color into tokens, light only

Add `--white`, `--ink`, `--on-ink`, `--stripe` and `--edge` (transparent in light). Replace every hex and `rgb()` color outside `tokens.css`. Shadows and the backdrop become `color-mix` of `--midnight`. The browser tab icon in `index.html` keeps its colors, since it can't use tokens.

Midnight does three jobs today, so each use is sorted:

| Job                          | Becomes                  | Where                                                                                      |
| ---------------------------- | ------------------------ | ------------------------------------------------------------------------------------------ |
| Text on the page or a panel  | `--ink`                  | Body, section links, icon hover, secondary button, search, card name, chart labels         |
| A fill                       | `--ink`, text `--on-ink` | Current section, status filter, activity type, follow-up shortcut, Won, messages           |
| Text on a bright brand fill  | stays `--midnight`       | Main button, New, Qualified, Proposal and Lost, "Today" badge, status badges               |

The "Today" and status badges set no text color today, so they get one.

Add the "no stray colors" test.

Done when: the baseline still matches exactly.

### 3. Dark values and the toggle

- `tokens.css` redefines the mode tokens under `:root[data-mode='dark']` and sets `color-scheme: dark`, so date pickers and checkboxes follow.
- The spec leaves four values open: grid `#14323D`, stripe `#08171D`, drop target `#05352A`, edge `#1E4653`.
- `ModeToggle` reads the mode from the page, switches it and saves it in `localStorage`.
- A short script in `index.html` applies the saved mode before anything is drawn. If storage is blocked, the app starts light and the toggle still works.
- Add the unit tests, and the end-to-end tests for switching, reloading and first paint.

Done when: the toggle switches the whole app and a reload keeps the choice.

### 4. What tokens alone don't reach

- The revenue chart's hover dot has a white ring built into the chart library. Give it the panel color.
- Give dialogs and chart tooltips the faint edge. Menus already have one.
- Add the end-to-end tests for dialogs, menus, messages and contrast, and fix what they find.

Done when: the contrast test passes on every screen.

### 5. Prove and finish

- Run the phase 1 spec again with the toggle hidden, then delete it.
- Run `layout.spec.ts` in both modes and look at every screenshot.
- Copy `dashboard` and `pipeline`, light and dark, 1280 wide, into `docs/changes/dark-mode/`.
- Use every screen and dialog in dark mode in a real browser.
- Update the brand skill, `spec.md` and `STATUS.md`, then run `npm run check`.

Done when: `npm run check` passes and you've seen the screenshots.

## Risks

| Risk                                                                                   | Handling                                                                 |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| A wrong Midnight swap leaves dark text on black, such as on the secondary button, or pale text on a bright badge | The table in phase 2, and the contrast test on every screen |
| Light mode changes by accident                                                         | Phase 1 baseline, compared after phases 2 and 5                          |
| The sample data is dated from today, so a baseline from another day won't match        | Take it again from a git worktree of the commit before the code changes  |
| A reload flashes white. In development, Vite adds styles only when the app's script runs, so setting the mode early is not enough | `index.html` links `tokens.css` and `base.css`, and a test blocks the app's script |
| Black on black: "Add organization" opened over the deal form is a black dialog on a black dialog | The edge, judged by eye. A lighter edge is one token away   |
| Won and Lost look alike in dark mode (1.5:1)                                           | Accepted in the spec, and judged again on the pipeline screenshot        |
| The contrast test is our own code and could miss some text, such as placeholders       | Also check by eye. A checking library would be a new dependency          |
| The choice belongs to one address in one browser, and another open tab changes only when reloaded | Accepted                                                       |

## Proof

| Success criterion                       | Shown by                                    |
| --------------------------------------- | ------------------------------------------- |
| 1. `npm run check` passes               | Run at the end of phase 5                   |
| 2. Toggle works and survives a reload   | `e2e/dark-mode.spec.ts`                     |
| 3. Screenshots in both modes            | Four files in `docs/changes/dark-mode/`     |
| Light mode looks as it did              | Phase 1 comparison, with no pixel different |

### Unit tests (Vitest)

`shared/ModeToggle.test.tsx`:

1. Starts light, offering "Switch to dark mode".
2. A click turns the page dark, saves it and offers "Switch to light mode". A second click goes back and saves that.
3. On a page that is already dark, it offers "Switch to light mode".
4. When storage throws, it still switches.

`App.test.tsx`:

5. The toggle is on every screen, including "not found".

`shared/styles/tokens.test.ts`:

6. In dark mode, each text color is at least 4.5:1 on every background it is used on, including Midnight on the bright fills and `--on-ink` on `--ink`.
7. No file in `src/` other than `tokens.css` names a color.

### End-to-end tests (Playwright, `e2e/dark-mode.spec.ts`)

1. The app starts light. The toggle turns the page and panels dark, and back.
2. The choice is still there after a reload, for dark and then for light.
3. Every section, a record page and the "not found" page have the toggle and stay dark.
4. With the app's script blocked, a reload in dark mode already shows the dark page color.
5. A dialog, an open picker, a chart tooltip and an error message follow the mode.
6. On every screen, and with a dialog and a message open, all visible text in dark mode is at least 4.5:1. White on Cerulean or Raspberry passes only at 14px semibold or larger.

Changed: `layout.spec.ts` checks that every screen fits and takes its screenshot in both modes, at 1280 and 1920 wide. The other end-to-end tests stay as they are and keep covering light mode.
