# Organizations

Part of [the spec](../spec.md). The table, record page, forms and deleting are in [records.md](records.md).

## Requirements

- **R11** Organization: name (required), website, industry, notes.

## Data

| Table           | Columns                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organizations` | `id`, `name`, `website`, `industry`, `notes`                                                                                                                    |

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET, POST /api/organizations`        | List (with contact count, open deals and open value), add        |
| `GET, PUT, DELETE /api/organizations/{id}` | Detail with contacts and deals, edit, delete                 |
