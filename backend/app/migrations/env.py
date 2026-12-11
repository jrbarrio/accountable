"""Alembic's environment: runs the migrations in the app's own transaction, or writes them as SQL for Postgres."""

from alembic import context

from app.crm import tables  # noqa: F401 (registers the CRM's tables)
from app.db import metadata

if context.is_offline_mode():
    context.configure(dialect_name="postgresql", target_metadata=metadata)
else:
    context.configure(connection=context.config.attributes["connection"], target_metadata=metadata)

with context.begin_transaction():
    context.run_migrations()
