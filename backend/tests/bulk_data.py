"""Tops a test database up to 500 contacts and 500 deals, for the speed test (R6).

DATABASE_URL=sqlite:///path/to/test.db uv run --offline backend/tests/bulk_data.py
"""

import os
import random
import sys
from datetime import timedelta

from app.crm import rules
from app.crm.tables import contacts, deals, organizations
from app.db import Database
from sqlalchemy import func, insert, select, update

TOTAL = 500


def count(connection, table, *where) -> int:
    return connection.scalar(select(func.count()).select_from(table).where(*where))


def top_up(connection) -> None:
    pick = random.Random(1)
    today = rules.today()

    organization_ids = list(connection.scalars(select(organizations.c.id)))
    connection.execute(
        insert(contacts),
        [
            {
                "organization_id": pick.choice(organization_ids),
                "name": f"Bulk Contact {n}",
                "status": pick.choice(rules.STATUSES),
                "email": f"bulk{n}@example.com",
            }
            for n in range(TOTAL - count(connection, contacts))
        ],
    )

    people = connection.execute(select(contacts.c.id, contacts.c.organization_id)).all()
    places = {stage: count(connection, deals, deals.c.stage == stage) for stage in rules.STAGES}
    added = []
    for n in range(TOTAL - count(connection, deals)):
        contact_id, organization_id = pick.choice(people)
        stage = pick.choice(rules.STAGES)
        days = pick.randint(-10, 90) if rules.is_open(stage) else -pick.randint(0, 360)
        added.append(
            {
                "name": f"Bulk deal {n}",
                "organization_id": organization_id,
                "contact_id": contact_id,
                "stage": stage,
                "value": pick.randrange(5_000, 100_000, 500),
                "probability": rules.USUAL_PROBABILITY[stage],
                "close_date": today + timedelta(days=days),
                "last_open_stage": rules.first_open_stage(stage),
                "position": places[stage],
            }
        )
        places[stage] += 1
    connection.execute(insert(deals), added)

    winners = select(deals.c.contact_id).where(deals.c.stage == "won")
    connection.execute(update(contacts).where(contacts.c.id.in_(winners)).values(status="customer"))


def main() -> None:
    # From the environment alone, so never the team's database that the settings file names
    url = os.environ.get("DATABASE_URL", "")
    if not url.startswith("sqlite:///"):
        sys.exit("Set DATABASE_URL to a SQLite test database. This is never for your own data.")
    database = Database(url)
    with database.write() as connection:
        top_up(connection)
    database.close()


if __name__ == "__main__":
    main()
