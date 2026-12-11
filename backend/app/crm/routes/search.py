from fastapi import APIRouter
from sqlalchemy import Select, select

from app.crm import schemas
from app.crm.tables import contacts, deals, organizations
from app.db import DatabaseDep

router = APIRouter(prefix="/search")

SHOWN = 5  # of each kind

ORGANIZATIONS = select(organizations.c.id, organizations.c.name, organizations.c.industry)
CONTACTS = select(contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")).join(
    organizations, contacts.c.organization_id == organizations.c.id
)
DEALS = select(deals.c.id, deals.c.name, deals.c.stage, organizations.c.name.label("organization_name")).join(
    organizations, deals.c.organization_id == organizations.c.id
)


def _matches(connection, query: Select, typed: str) -> dict:
    """The first few records with the typed text in their name, in name order, and how many there are.

    Names are compared here, not in SQL, where SQLite ignores case only for the letters A to Z.
    """
    wanted = typed.casefold()
    found = [row for row in connection.execute(query).mappings() if wanted in row["name"].casefold()]
    found.sort(key=lambda row: (row["name"].casefold(), row["id"]))
    return {"total": len(found), "matches": found[:SHOWN]}


@router.get("", response_model=schemas.SearchResults)
def search(q: schemas.SearchText, database: DatabaseDep):
    with database.read() as connection:
        return {
            "organizations": _matches(connection, ORGANIZATIONS, q),
            "contacts": _matches(connection, CONTACTS, q),
            "deals": _matches(connection, DEALS, q),
        }
