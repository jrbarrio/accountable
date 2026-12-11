# Contacts

Part of [the spec](../spec.md). The table, record page, forms and deleting are in [records.md](records.md).

## Requirements

- **R10** Contacts can be filtered by status.
- **R12** Contact: name, organization and status (all required), email, phone, job title.
- **R15** A contact can't change organization while they are the main contact on any open deal.

## Forms and messages

- New contacts start as Lead.
- Organization change blocked: "Jane Okafor is the main contact on 2 open deals. Give those deals another contact first."

## Data

| Table           | Columns                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contacts`      | `id`, `organization_id`, `name`, `email`, `phone`, `job_title`, `status` (lead, qualified, customer), `added_by`, `changed_by`                                  |

## API

| Endpoint                              | Purpose                                                          |
| ------------------------------------- | ---------------------------------------------------------------- |
| `GET, POST /api/contacts`             | List (with organization name), add                               |
| `GET, PUT, DELETE /api/contacts/{id}` | Detail with deals and timeline, edit, delete                     |
