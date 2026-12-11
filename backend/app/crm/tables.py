from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
    and_,
    or_,
)

from app.crm.rules import OPEN_STAGES, STAGES, STATUSES
from app.db import metadata

ACTIVITY_TYPES = ("note", "call", "email", "stage")

# 64 bits, as the ids the API accepts are. SQLite numbers rows itself only in an INTEGER column.
BIG = BigInteger().with_variant(Integer, "sqlite")


def _table(name: str, *columns) -> Table:
    # sqlite_autoincrement: a deleted record's id, and so its address, is never given to another.
    return Table(
        name,
        metadata,
        Column("id", BIG, primary_key=True),
        *columns,
        # Email addresses, empty for the sample data
        Column("added_by", String),
        Column("changed_by", String),
        sqlite_autoincrement=True,
    )


def adding(person: str) -> dict[str, str]:
    """Who added a new record, who is also the last to have changed it."""
    return {"added_by": person, "changed_by": person}


def _text(name: str) -> Column:
    return Column(name, String, nullable=False, default="")


organizations = _table(
    "organizations",
    Column("name", String, nullable=False),
    _text("website"),
    _text("industry"),
    Column("notes", Text, nullable=False, default=""),
)

contacts = _table(
    "contacts",
    Column("organization_id", BIG, ForeignKey("organizations.id"), nullable=False, index=True),
    Column("name", String, nullable=False),
    _text("email"),
    _text("phone"),
    _text("job_title"),
    Column("status", String, nullable=False),
)
contacts.append_constraint(CheckConstraint(contacts.c.status.in_(STATUSES), name="status"))

deals = _table(
    "deals",
    Column("organization_id", BIG, ForeignKey("organizations.id"), nullable=False, index=True),
    Column("contact_id", BIG, ForeignKey("contacts.id"), nullable=False, index=True),
    Column("name", String, nullable=False),
    Column("stage", String, nullable=False),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("previous_close_date", Date),
    Column("last_open_stage", String, nullable=False),
    Column("position", Integer, nullable=False),
)
deals.append_constraint(CheckConstraint(deals.c.stage.in_(STAGES), name="stage"))
deals.append_constraint(CheckConstraint(deals.c.last_open_stage.in_(OPEN_STAGES), name="last_open_stage"))
deals.append_constraint(CheckConstraint(deals.c.value >= 0, name="value"))
deals.append_constraint(CheckConstraint(and_(deals.c.probability >= 0, deals.c.probability <= 100), name="probability"))

activities = _table(
    "activities",
    Column("contact_id", BIG, ForeignKey("contacts.id"), index=True),
    Column("deal_id", BIG, ForeignKey("deals.id"), index=True),
    Column("type", String, nullable=False),
    Column("description", Text, nullable=False),
    Column("happened_at", DateTime, nullable=False, index=True),  # UTC
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
)
activities.append_constraint(CheckConstraint(activities.c.type.in_(ACTIVITY_TYPES), name="type"))
activities.append_constraint(
    CheckConstraint(
        or_(
            and_(activities.c.contact_id.is_not(None), activities.c.deal_id.is_(None)),
            and_(activities.c.contact_id.is_(None), activities.c.deal_id.is_not(None)),
        ),
        name="one_parent",
    )
)
