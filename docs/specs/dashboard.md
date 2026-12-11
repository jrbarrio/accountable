# Dashboard

Part of [the spec](../spec.md). The look is in [design.md](design.md).

## Requirements

- **R33** Headline figures: open pipeline, expected revenue, won this month, won in the last 12 months.
- **R34** Revenue won by month (line chart) and deals won by month (bar chart).
- **R35** A visual of the open pipeline by stage.
- **R36** A sales funnel from New to Won: a deal counts at every stage up to its current one, a lost deal up to the stage it was lost from.
- **R37** The 10 most recent activities, and every follow-up not yet done, for the whole team.
- **R38** All figures match the data and update without a reload.

## Screen

```
Accountable   (Dashboard)  Organizations  Contacts  Deals  Pipeline   [Search] (JO)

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
- Each entry in Recent activity shows who added it.

## Calculations

- Funnel: Won deals reach Won, open deals reach their stage, lost deals reach `last_open_stage`. Each funnel stage is the total value of deals that reach it or further.
- Won by month: Won deals grouped by the month of `close_date`.

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET /api/dashboard`                  | Every dashboard figure in one response                           |

## Choices beyond the requirements

- A lost deal counts in the funnel up to its last open stage, so a deal moved from Won to Lost no longer counts as won.
- A deal created as Lost counts in the funnel at New only.
- Dashboard charts cover the last 12 months, including the current one.

## Known limitations

- **The deals-won chart looks flat.** The sample data has 16 won deals over 12 months, so most bars are 1.
- **Months turn at different times.** A deal won by a teammate who is already into next month isn't in your figures until your month turns.
