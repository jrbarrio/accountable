"""Reads that more than one route needs."""

from fastapi import HTTPException
from sqlalchemy import Table, func, select

from app.crm import rules
from app.crm.tables import activities, contacts, deals, organizations


def get_or_404(connection, table: Table, record_id: int, what: str):
    row = connection.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise HTTPException(404, f"{what} not found.")
    return row


def count(connection, table: Table, *where) -> int:
    return connection.scalar(select(func.count()).select_from(table).where(*where))


def find_contacts(connection, *where) -> list[dict]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [dict(row) for row in connection.execute(query).mappings()]


def find_deals(connection, *where) -> list[dict]:
    """Deals with their names and worked-out figures, in board order."""
    employers = organizations.alias("employers")  # where the contact works now
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
            contacts.c.organization_id.label("contact_organization_id"),
            employers.c.name.label("contact_organization_name"),
        )
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .join(contacts, deals.c.contact_id == contacts.c.id)
        .join(employers, contacts.c.organization_id == employers.c.id)
        .where(*where)
    )
    today = rules.today()
    found = [
        dict(
            row,
            expected_revenue=rules.expected_revenue(row["value"], row["probability"]),
            is_late=rules.is_late(row["stage"], row["close_date"], today),
        )
        for row in connection.execute(query).mappings()
    ]
    return sorted(found, key=lambda d: (rules.STAGES.index(d["stage"]), d["position"], d["id"]))


def find_activities(connection, *where, order=None, limit: int | None = None) -> list[dict]:
    """Activities with the name of their contact or deal, newest first unless told otherwise."""
    query = (
        select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
        .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .where(*where)
        .order_by(*(order or (activities.c.happened_at.desc(), activities.c.id.desc())))
        .limit(limit)
    )
    today = rules.today()
    return [
        dict(
            row,
            follow_up_status=rules.follow_up_status(row["follow_up_date"], today)
            if row["follow_up_date"]
            else None,
        )
        for row in connection.execute(query).mappings()
    ]
