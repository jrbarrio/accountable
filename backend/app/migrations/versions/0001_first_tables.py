"""The CRM's four tables, each saying who added and last changed its records

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

# 64 bits, as the ids the API accepts are. SQLite numbers rows itself only in an INTEGER column.
BIG = sa.BigInteger().with_variant(sa.Integer(), "sqlite")


def _table(name: str, *columns) -> None:
    op.create_table(
        name,
        sa.Column("id", BIG, nullable=False),
        *columns,
        sa.Column("added_by", sa.String()),
        sa.Column("changed_by", sa.String()),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{name}")),
        # A deleted record's id is never given to another
        sqlite_autoincrement=True,
    )


def _text(name: str) -> sa.Column:
    return sa.Column(name, sa.String(), nullable=False)


def _link(table: str, column: str, target: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([column], [f"{target}.id"], name=op.f(f"fk_{table}_{column}_{target}"))


def _check(table: str, name: str, condition: str) -> sa.CheckConstraint:
    return sa.CheckConstraint(condition, name=op.f(f"ck_{table}_{name}"))


def _index(table: str, column: str) -> None:
    op.create_index(op.f(f"ix_{table}_{column}"), table, [column])


def upgrade() -> None:
    _table(
        "organizations",
        _text("name"),
        _text("website"),
        _text("industry"),
        sa.Column("notes", sa.Text(), nullable=False),
    )

    _table(
        "contacts",
        sa.Column("organization_id", BIG, nullable=False),
        _text("name"),
        _text("email"),
        _text("phone"),
        _text("job_title"),
        _text("status"),
        _link("contacts", "organization_id", "organizations"),
        _check("contacts", "status", "status IN ('lead', 'qualified', 'customer')"),
    )
    _index("contacts", "organization_id")

    _table(
        "deals",
        sa.Column("organization_id", BIG, nullable=False),
        sa.Column("contact_id", BIG, nullable=False),
        _text("name"),
        _text("stage"),
        sa.Column("value", sa.BigInteger(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date(), nullable=False),
        sa.Column("previous_close_date", sa.Date()),
        _text("last_open_stage"),
        sa.Column("position", sa.Integer(), nullable=False),
        _link("deals", "organization_id", "organizations"),
        _link("deals", "contact_id", "contacts"),
        _check("deals", "stage", "stage IN ('new', 'qualified', 'proposal', 'negotiation', 'won', 'lost')"),
        _check("deals", "last_open_stage", "last_open_stage IN ('new', 'qualified', 'proposal', 'negotiation')"),
        _check("deals", "value", "value >= 0"),
        _check("deals", "probability", "probability >= 0 AND probability <= 100"),
    )
    _index("deals", "organization_id")
    _index("deals", "contact_id")

    _table(
        "activities",
        sa.Column("contact_id", BIG),
        sa.Column("deal_id", BIG),
        _text("type"),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("happened_at", sa.DateTime(), nullable=False),
        sa.Column("follow_up_date", sa.Date()),
        sa.Column("done", sa.Boolean(), nullable=False),
        _link("activities", "contact_id", "contacts"),
        _link("activities", "deal_id", "deals"),
        _check("activities", "type", "type IN ('note', 'call', 'email', 'stage')"),
        _check(
            "activities",
            "one_parent",
            "contact_id IS NOT NULL AND deal_id IS NULL OR contact_id IS NULL AND deal_id IS NOT NULL",
        ),
    )
    _index("activities", "contact_id")
    _index("activities", "deal_id")
    _index("activities", "happened_at")

    # Row level security with no policies: Supabase's Data API, which the publishable key reaches, can then
    # read and write nothing. The app owns the tables, so it isn't held back. SQLAlchemy has no construct
    # for this.
    if op.get_context().dialect.name == "postgresql":
        for table in ("alembic_version", "organizations", "contacts", "deals", "activities"):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
