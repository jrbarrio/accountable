# Activities and follow-ups

Part of [the spec](../spec.md). The record pages that hold timelines are in [records.md](records.md), and the dashboard's follow-ups are in [dashboard.md](dashboard.md).

## Requirements

- **R29** A note, call or email can be logged on a contact or deal, with a description, when it happened (not in the future) and an optional follow-up date.
- **R30** Timelines are newest first. A contact's timeline includes entries from their deals, labelled with the deal.
- **R31** Activities can be edited and deleted. Stage entries can only be deleted.
- **R32** A follow-up stays on the dashboard, as overdue, today or upcoming, until marked done. It can be marked not done again.

## Activity box and timeline

- The activity box starts on Call with the time set to now, which keeps up with the clock until changed. Follow-up shortcuts are Tomorrow, In 3 days and Next week. Ctrl+Enter (Cmd+Enter on Mac) saves.
- Each timeline entry shows its type, description, time, who added it, deal (on contact pages), follow-up with a done checkbox, and edit and delete.

## Data

| Table           | Columns                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `activities`    | `id`, `contact_id` or `deal_id` (exactly one), `type` (note, call, email, stage), `description`, `happened_at`, `follow_up_date`, `done`, `added_by`, `changed_by` |

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `POST /api/activities`                | Log an activity                                                  |
| `PUT, DELETE /api/activities/{id}`    | Edit, delete                                                     |
| `PUT /api/activities/{id}/done`       | `{done}`                                                         |

The Copilot ([copilot.md](copilot.md)) calls the first and last of these, once a person has confirmed, to add a note, call, email or follow-up and to mark one done. It doesn't edit or delete activities.

## Choices beyond the requirements

- Stage entries can be deleted but not edited. Activities can't be moved to another contact or deal.
- A follow-up due today is "Today", not overdue.
- Giving a follow-up a new date marks it not done.

## Known limitations

- **A deal's history follows its main contact.** If the contact is changed, earlier calls on that deal appear on the new person's timeline.
- **Follow-ups belong to nobody in particular.** Everyone sees all of them on the dashboard, and anyone can mark one done.
