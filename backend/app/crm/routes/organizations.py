from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, func, insert, select, update

from app.auth import PersonDep
from app.crm import queries, rules, schemas
from app.crm.tables import adding, contacts, deals, organizations
from app.db import DatabaseDep

router = APIRouter(prefix="/organizations")


def _refusal(connection, organization) -> str | None:
    organization_id = organization["id"]
    return rules.delete_refusal(
        organization["name"],
        {
            "contacts": queries.count(connection, contacts, contacts.c.organization_id == organization_id),
            "deals": queries.count(connection, deals, deals.c.organization_id == organization_id),
        },
    )


@router.get("", response_model=list[schemas.OrganizationRow])
def list_organizations(database: DatabaseDep):
    with database.read() as connection:
        people = dict(
            connection.execute(
                select(contacts.c.organization_id, func.count()).group_by(contacts.c.organization_id)
            ).all()
        )
        pipeline = {
            organization_id: (count, value)
            for organization_id, count, value in connection.execute(
                select(deals.c.organization_id, func.count(), func.sum(deals.c.value))
                .where(deals.c.stage.in_(rules.OPEN_STAGES))
                .group_by(deals.c.organization_id)
            )
        }
        rows = connection.execute(
            select(organizations).order_by(func.lower(organizations.c.name), organizations.c.id)
        ).mappings()
        return [
            dict(
                row,
                contact_count=people.get(row["id"], 0),
                open_deals=pipeline.get(row["id"], (0, 0))[0],
                # Postgres gives the sum of 64-bit values as a Decimal
                open_value=int(pipeline.get(row["id"], (0, 0))[1]),
            )
            for row in rows
        ]


@router.post("", response_model=schemas.Organization, status_code=201)
def add_organization(data: schemas.OrganizationIn, database: DatabaseDep, person: PersonDep):
    with database.write() as connection:
        result = connection.execute(insert(organizations).values(data.model_dump() | adding(person)))
        return queries.get_or_404(connection, organizations, result.inserted_primary_key[0], "Organization")


@router.get("/{organization_id}", response_model=schemas.OrganizationDetail)
def get_organization(organization_id: schemas.Id, database: DatabaseDep):
    with database.read() as connection:
        organization = queries.get_or_404(connection, organizations, organization_id, "Organization")
        return dict(
            organization,
            contacts=queries.find_contacts(connection, contacts.c.organization_id == organization_id),
            deals=queries.find_deals(connection, deals.c.organization_id == organization_id),
            delete_refusal=_refusal(connection, organization),
        )


@router.put("/{organization_id}", response_model=schemas.Organization)
def edit_organization(
    organization_id: schemas.Id, data: schemas.OrganizationIn, database: DatabaseDep, person: PersonDep
):
    with database.write() as connection:
        queries.get_or_404(connection, organizations, organization_id, "Organization")
        values = data.model_dump() | {"changed_by": person}
        connection.execute(update(organizations).where(organizations.c.id == organization_id).values(values))
        return queries.get_or_404(connection, organizations, organization_id, "Organization")


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: schemas.Id, database: DatabaseDep):
    with database.write() as connection:
        organization = queries.get_or_404(connection, organizations, organization_id, "Organization")
        if refusal := _refusal(connection, organization):
            raise HTTPException(409, refusal)
        connection.execute(delete(organizations).where(organizations.c.id == organization_id))
