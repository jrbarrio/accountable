# Search

Part of [the spec](../spec.md). The search box in each table is separate, and is in [records.md](records.md).

## Requirements

- **R47** A search box in the top bar finds any organization, contact or deal by part of its name, ignoring case, with the same results on SQLite and Postgres.

## The search box

```
[ (icon) war                   ]
+------------------------------+
| Organizations                |
|  Tideway Software            |
|  Software                    |
| Contacts                     |
|  Helen Ward                  |
|  Castellan Foods             |
| Deals                        |
|  Warehouse process review    |
|  Kestrel Freight · Proposal  |
+------------------------------+
```

- In the top bar on every screen, between the sections and the menu button. It has a magnifying glass, the placeholder "Search" and the label "Search organizations, contacts and deals".
- Results appear below as you type, from the first character, in three groups: Organizations, Contacts and Deals. A group with no matches is left out.
- Each group shows up to 5, in name order, then "3 more" or however many are left. Type more to narrow them.
- Under each name: an organization's industry, a contact's organization, a deal's organization and stage.
- The first result is highlighted. The arrow keys move, and Enter or a click opens the record's page, clears the box and closes the list. Escape or a click elsewhere closes it.
- Enter with no result to open, as while it still says "Searching…", closes the list and keeps the text. Clicking the box shows the results again.
- While waiting: "Searching…". No match: "No matches for “zzz”." Failure: "Couldn't search. Check your connection, then try again."
- A late reply to earlier typing never replaces newer results.

## Matching

- The typed text, without spaces at either end, can be anywhere in the name.
- The backend compares names in Python (`casefold`), not in SQL: SQLite ignores case only for the letters A to Z, while Postgres does for all of them.

## API

| Endpoint             | Purpose                                                       |
| -------------------- | ------------------------------------------------------------- |
| `GET /api/search?q=` | For each kind, up to 5 matches and how many there are in all |

`q` is 1 to 200 characters.

## Known limitations

- **Names only.** Emails, phone numbers, websites and notes aren't searched. The table search boxes cover what their tables show.
- **Accents count.** "Jose" doesn't find "José".
- **Every search reads every name.** That is quick at 500 of each, and would need an index well beyond it.
