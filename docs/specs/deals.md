# Deals

Part of [the spec](../spec.md). The table, record page, forms and deleting are in [records.md](records.md), and order on the board is in [pipeline.md](pipeline.md).

## Requirements

- **R13** Deal: name, organization, main contact, stage, value in US dollars, probability and close date (all required). A new organization or contact can be added from inside the deal form.
- **R14** An open deal's main contact belongs to the deal's organization. Won and Lost deals keep their contact if that person later moves.

### Stages

- **R19** Stages, in order, with usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **R20** A deal takes its new stage's probability when it moves. A probability set by hand stays until the stage changes.
- **R21** Moving to Won or Lost sets the close date to today, which can then be edited, though not to a future date. Moving back to an open stage restores the expected date.
- **R22** Winning a deal makes its main contact a customer. Moving it back leaves the status alone.
- **R23** Each change of stage adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline and recent activity.
- **R24** An open deal whose close date has passed is late, and stands out in tables and on the board.

## Forms and messages

- The deal's contact picker lists that organization's people. On a Won or Lost deal it also keeps a contact who has moved, shown as "Jane Okafor (now at Contoso)".
- In the deal form, the pickers offer "Add organization" and "Add contact" (once an organization is chosen). Each opens the usual form on top, with the typed name and the organization filled in. Saving it selects the new record. A new contact given another organization takes the deal there too.
- New deals start at New, closing in 30 days.
- Changing the stage in the deal form updates the probability and close date fields before saving. The date is labelled "Expected close" or "Closed".
- Reopening blocked: "Jane Okafor no longer works at Northwind Logistics. Edit the deal and choose another contact to reopen it."

## Data

| Table           | Columns                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deals`         | `id`, `organization_id`, `contact_id`, `name`, `stage`, `value` (64-bit integer), `probability` (0 to 100), `close_date`, `previous_close_date`, `last_open_stage`, `position`, `added_by`, `changed_by` |

`previous_close_date` and `last_open_stage` hold what the timeline can't be trusted for, since its entries can be deleted.

## Rules

**Contact and organization:** the main contact must work at the deal's organization when a deal is created, when either one is changed, and whenever the deal is open. So a Won or Lost deal whose contact has since moved can still be edited, but reopening it is refused until it has a contact at the organization.

**Changing stage** (by dragging, from the edit form or by the Copilot, which moves a deal the way a drag does, to the top of the column):

1. `probability` is the value sent with the change, or else the new stage's usual one.
2. Moving to Won or Lost: if the old stage was open, copy `close_date` to `previous_close_date`. Set `close_date` to the date sent, or else today.
3. Moving from Won or Lost to an open stage: set `close_date` to the date sent, or else `previous_close_date`, or else leave it. Clear `previous_close_date`.
4. Moving to an open stage sets `last_open_stage` to it.
5. Moving to Won sets the main contact's status to customer.
6. Add a `stage` activity.

**Creating a deal:** `last_open_stage` is its stage, or New if created as Won or Lost. A deal created as Won also makes the contact a customer. No stage entry is added.

**Calculations:**

- Expected revenue of a deal: `value × probability / 100`, rounded half up.
- Late: stage is open and `close_date` is before today, as it is for the person looking.

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET, POST /api/deals`                | List in board order (with names, `is_late`, expected revenue), add |
| `GET, PUT, DELETE /api/deals/{id}`    | Detail with timeline, edit, delete                               |

In `PUT /api/deals/{id}`, `probability` and `close_date` are optional: left out, the stage rules apply, or the saved value is kept if the stage is the same. Deals are returned with `previous_close_date`, so the form can show the date that reopening restores.

## Choices beyond the requirements

- Deal values are whole dollars. Every deal has a close date.
- A Won or Lost deal's close date, and the time an activity happened, can't be in the future.
- A close date is checked when it is changed, and whenever an open deal is closed, so winning with a future date is refused even if it is the saved expected one. Otherwise a saved date is accepted as it is, even if a teammate further east set it and it is still tomorrow for you.
- A Won or Lost deal whose contact has moved can't be reopened until it has a contact at its organization.
- An organization or contact added from inside the deal form is kept even if the deal is cancelled.
- Expected revenue is rounded to whole dollars for each deal, then added up, so totals always agree.
