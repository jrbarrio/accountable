# Design

Part of [the spec](../spec.md). The layout of each screen is in its area file.

## Look and feel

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
- Money, percentages, dates and phone numbers are in JetBrains Mono inside a line of text too, such as "$11,300 expected". Counts written into a label, such as "6 deals" or "12 organizations", stay in Instrument Sans, as do badges. A date is never split over two lines.
- Delete buttons are filled Raspberry on record pages and in the confirmation. The trash icons in tables, timelines and the "can't delete" dialog are drawn in the darker raspberry, as they sit straight on the panel.
- A table's search box has a clear button in the muted color, in place of Chrome's blue one.
- Panels have 16px corners and no outline. Controls have 8px corners, badges are pills. Spacing steps in 8px. No gradients, and no single-edge borders on panels or the page top.
- Color is never the only signal: stages show their name, late deals say "Late", and a failed Copilot tool says "Failed".
- The Copilot's panel uses only colors already here: a panel (white, or black in dark mode), the person's messages in a Midnight fill, a confirm card in the page color like a board's deal card, errors in the raspberry text color, and tool names and arguments in JetBrains Mono. It adds no color and no new dark mode value.
- White text on Cerulean or Raspberry is at least 14px semibold.
- Motion answers actions (dragging, opening a dialog). Charts draw once. Reduced-motion settings are respected.
- Keyboard focus is visible and icon buttons have text labels.
- Copy is plain business English with short labels and no exclamation marks.
- Money reads `$12,500`, shortened on chart axes and funnel labels (`$20K`, `$1.54M`). Dates read `Dec 8, 2026`.

The navigation sits across the top on the page background: the name "Accountable", then the five sections, the current one in a Midnight pill with white text. This leaves the full width for the board. At the far right are the [search box](search.md), the Copilot button, which opens [the Copilot's panel](copilot.md#the-panel) down the right-hand side beside the page, and the button with your initials, which opens [the menu](sign-in.md#the-menu). The Copilot button has the same shape as the section pills, with an outline-style Lucide sparkles icon, and while the panel is open it takes the current section's Midnight pill look (Sea Mist in dark mode).

The dashboard and pipeline follow mockup C (`docs/mockups/c-dashboard.html` and `c-pipeline.html`, with screenshots beside them). The mockups show the look only, in light mode. Where they differ from this spec, the spec wins.

- Styling is CSS Modules. Every color is a CSS custom property in `shared/styles/tokens.css`, with a value for each mode, so components name no colors of their own.
- The chosen theme (Light, Dark or System) is saved in the browser's `localStorage` and applied before the page is first drawn, so a reload in dark mode doesn't flash light. The sign-in screen follows it too.
- System shows light or dark mode as the device is set, and changes with it without a reload.

## Dark mode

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

## Choices beyond the requirements

- The serif accent font is used for the dashboard's opening sentence, in place of a tagline.
- The theme choice belongs to one address in one browser, not to the person or the data, so signing out, `npm run seed` and restoring a backup leave it alone. A tab that is already open keeps its choice until it is reloaded. If the browser blocks storage, the app starts light, and a choice lasts until a reload.

## Known limitations

### Brand

- **Some brand colors are hard to read.** White text is 3.96:1 on Cerulean and 3.62:1 on Raspberry (the usual minimum is 4.5:1). Marigold and Coral are hard to tell apart side by side. In light mode, links and overdue dates are 4.21:1 on the raspberry tint, and Sea Green, Marigold and Coral are under 3:1 as chart marks on white. In dark mode, Won (Sea Mist) and Lost (grey) look alike. Accountable keeps the brand and labels every colored mark in words.

### Look (mockup C)

- **It shows less at once.** At 1280×720 a board column shows two whole cards (three at 1440×900), and the dashboard's figures and revenue chart run off the first screen.
