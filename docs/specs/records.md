# Tables, record pages, forms and deleting

Part of [the spec](../spec.md). What the sections share. What is particular to one is in its own area file.

## Requirements

### Tables

- **R7** Organizations, Contacts and Deals each have a table with a search box that matches any text in the row, ignoring case.
- **R8** Clicking a heading sorts by it, and clicking again reverses. Stages sort in pipeline order and statuses as lead, qualified, customer.
- **R9** Each table has a button to add a record, and edit and delete on each row.

### Record pages

- **R16** An organization's page shows its contacts and deals. A contact's page shows the organization, deals and timeline. A deal's page shows its details, organization, contact and timeline.

### Deleting

- **R17** Every delete asks first.
- **R18** A delete is refused while records are linked, and the message says what they are.

| Record       | Can't be deleted while it has |
| ------------ | ----------------------------- |
| Organization | contacts or deals             |
| Contact      | deals or activities           |
| Deal         | activities                    |

## Tables

All three share one component: search, filter (contacts only), "Add" button, record count, sortable headings, row actions. Clicking a row opens the record. Search, filter and sort live in the address, so Back returns to the same view. All rows are shown, with the headings fixed while scrolling.

| Table         | Columns                                                            | First sorted by |
| ------------- | ------------------------------------------------------------------ | --------------- |
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value          | Name            |
| Contacts      | Name, Organization, Job title, Email, Phone, Status                | Name            |
| Deals         | Name, Organization, Contact, Stage, Value, Probability, Close date | Close date      |

A late deal's row is tinted raspberry and carries a "Late" badge.

## Record pages

```
Jane Okafor  (Customer)                                    [Edit] [Delete]
Operations director at Northwind Logistics

+------------------+  +-------------------------------------------------+
| Details          |  | (Call)  Note  Email                             |
+------------------+  | [ What happened?                              ] |
| Deals            |  | When [now]   Follow up [Tomorrow] [date]        |
|                  |  |                                      [Log call] |
+------------------+  +-------------------------------------------------+
                      | Timeline                                        |
                      +-------------------------------------------------+
```

- Every record page's details end with who added the record and who last changed it ([sign-in.md](sign-in.md#who-added-and-changed)).
- A deal's page has the same layout, with value, probability, expected revenue, close date, organization and contact as its details.
- A contact's deals each show their organization, which may be one the person has since left.
- An organization's page shows its details, then its contacts and its deals, each with an "Add" button that fills in the organization.

## Forms and messages

Add and edit open in a dialog, with errors shown beside each field.

- Organization and contact pickers can be searched.
- Escape closes an open list first, then the dialog on top, from a picker as from any other field. It never empties a picker.
- Confirm: "Delete Website rebuild? This can't be undone."
- Blocked: "Northwind Logistics can't be deleted yet. It has 3 contacts and 2 deals. Move or delete them first." The dialog lists them, with links, and delete buttons for activities.
- Empty: "No deals yet. Add your first deal." or "No contacts match your search."
- Load failure: "Couldn't load deals. Check your connection, then reload."
- A save that can't reach the server: "Couldn't reach Accountable. Check your connection, then try again." The form stays open with what was typed. Nothing is queued to send later.
- Saving or deleting a record that someone else has deleted is refused: "Deal not found."

## Choices beyond the requirements

- Names and other short fields hold up to 200 characters, notes and activity descriptions up to 5,000, a deal's value is at most $1,000,000,000,000, and no date is before 1900. The form says so beside the field.

## Known limitations

- **Deleting takes many steps.** A deal with history needs every entry deleted first, and an organization needs everything under it cleared. The "can't delete" dialog lists the linked records so they are easy to reach. Alternative: delete activities along with their contact or deal.
- **The later save wins, with no warning.** A form sends every field, so one opened before a teammate's change puts the old values back. On a deal that includes its stage, and the timeline records the move.
- **Screens don't update on their own.** A teammate's changes appear when you open a screen, save something or come back to the window.
