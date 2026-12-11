from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, insert, or_, select, update

from app.auth import PersonDep
from app.crm import queries, rules, schemas
from app.crm.tables import activities, adding, contacts, deals, organizations
from app.db import DatabaseDep

router = APIRouter(prefix="/contacts")


def _refusal(connection, contact) -> str | None:
    contact_id = contact["id"]
    return rules.delete_refusal(
        contact["name"],
        {
            "deals": queries.count(connection, deals, deals.c.contact_id == contact_id),
            "activities": queries.count(connection, activities, activities.c.contact_id == contact_id),
        },
        subject="They have",
    )


def _one(connection, contact_id: int) -> dict:
    found = queries.find_contacts(connection, contacts.c.id == contact_id)
    if not found:
        raise HTTPException(404, "Contact not found.")
    return found[0]


@router.get("", response_model=list[schemas.Contact])
def list_contacts(database: DatabaseDep):
    with database.read() as connection:
        return queries.find_contacts(connection)


@router.post("", response_model=schemas.Contact, status_code=201)
def add_contact(data: schemas.ContactIn, database: DatabaseDep, person: PersonDep):
    with database.write() as connection:
        queries.get_or_404(connection, organizations, data.organization_id, "Organization")
        result = connection.execute(insert(contacts).values(data.model_dump() | adding(person)))
        return _one(connection, result.inserted_primary_key[0])


@router.get("/{contact_id}", response_model=schemas.ContactDetail)
def get_contact(contact_id: schemas.Id, database: DatabaseDep):
    with database.read() as connection:
        contact = _one(connection, contact_id)
        # Their own activities, and those on deals where they are the main contact.
        timeline = queries.find_activities(
            connection,
            or_(
                activities.c.contact_id == contact_id,
                activities.c.deal_id.in_(select(deals.c.id).where(deals.c.contact_id == contact_id)),
            ),
        )
        return dict(
            contact,
            deals=queries.find_deals(connection, deals.c.contact_id == contact_id),
            activities=timeline,
            delete_refusal=_refusal(connection, contact),
        )


@router.put("/{contact_id}", response_model=schemas.Contact)
def edit_contact(contact_id: schemas.Id, data: schemas.ContactIn, database: DatabaseDep, person: PersonDep):
    with database.write() as connection:
        contact = _one(connection, contact_id)
        queries.get_or_404(connection, organizations, data.organization_id, "Organization")
        if data.organization_id != contact["organization_id"]:
            open_deals = queries.count(
                connection,
                deals,
                deals.c.contact_id == contact_id,
                deals.c.stage.in_(rules.OPEN_STAGES),
            )
            if open_deals:
                noun, those = ("deal", "that deal") if open_deals == 1 else ("deals", "those deals")
                raise HTTPException(
                    409,
                    f"{contact['name']} is the main contact on {open_deals} open {noun}. "
                    f"Give {those} another contact first.",
                )
        values = data.model_dump() | {"changed_by": person}
        connection.execute(update(contacts).where(contacts.c.id == contact_id).values(values))
        return _one(connection, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: schemas.Id, database: DatabaseDep):
    with database.write() as connection:
        if refusal := _refusal(connection, _one(connection, contact_id)):
            raise HTTPException(409, refusal)
        connection.execute(delete(contacts).where(contacts.c.id == contact_id))
