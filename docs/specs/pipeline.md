# Pipeline

Part of [the spec](../spec.md). Stages and what changing one does are in [deals.md](deals.md), and the look is in [design.md](design.md).

## Requirements

- **R25** One column for each stage, with the deals as cards.
- **R26** Dragging a card to another column changes the stage, and dragging within a column changes its place. A card can be dropped anywhere in a column and stays there.
- **R27** A deal can be added straight into a column, at that stage.
- **R28** The board shows the total value and expected revenue of open deals and each stage's share of that value, and each column shows its own totals. They change as soon as a card moves.

## Screen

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

## Moving cards

**Order on the board:** a drag saves the exact place and renumbers `position` in the affected columns. New deals, and deals whose stage is changed in a form, go to the top.

- A board drop updates the screen immediately. If the save fails, the card goes back and a message says so.

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `POST /api/deals/{id}/move`           | `{stage, position}` from the board, and from the Copilot with position 0 |

## Known limitations

- **The drag-and-drop library is quiet.** `@hello-pangea/dnd` has had no release since early 2025 and its original maintainer has stepped back. It is still the best fit for an ordered board with keyboard support. The fallback is `dnd-kit`.
- **Won and Lost columns grow without limit.** The board shows every card. It is tested with 500 deals.
- **The board can be behind.** A drop saves a place by number, so if a teammate has moved cards since the board loaded, the card can land a place or two from where it was dropped.
