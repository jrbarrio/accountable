"""${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
"""

import sqlalchemy as sa
from alembic import op
${imports if imports else ""}
revision = ${repr(up_revision)}
down_revision = ${repr(down_revision)}
branch_labels = ${repr(branch_labels)}
depends_on = ${repr(depends_on)}


# Migrations only add, and what they add can be left empty, so the previous version of the app still works.
# On Postgres a new table needs row level security turned on.
def upgrade() -> None:
    ${upgrades if upgrades else "pass"}
