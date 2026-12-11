"""Gets the database ready as the app starts, and is `npm run seed`: back up, rebuild and refill."""

import sys
from datetime import datetime
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import Connection, MetaData, inspect

from app import settings
from app.crm import sample_data
from app.db import Database, backup, metadata


class NotSqlite(Exception):
    pass


def migrations(connection: Connection | None = None) -> Config:
    """Alembic's configuration, to run the migrations on this connection or to write their SQL."""
    config = Config()
    config.set_main_option("script_location", "app:migrations")
    config.attributes["connection"] = connection
    return config


def migrate(connection: Connection) -> None:
    command.upgrade(migrations(connection), "head")


def _is_newer(version: tuple[str, ...]) -> bool:
    """Whether a later version of the app has changed the tables."""
    known = {script.revision for script in ScriptDirectory.from_config(migrations()).walk_revisions()}
    return not set(version) <= known


def prepare(database: Database) -> None:
    """Bring the tables up to date, and put the sample data in ones just made.

    All of it is one transaction, run by one copy of the app at a time.
    """
    with database.write() as connection:
        # Which migrations it has had: none if it is new, or was made before there were any
        version = MigrationContext.configure(connection).get_current_heads()
        if _is_newer(version):
            return
        if database.path and not version and set(inspect(connection).get_table_names()) & set(metadata.tables):
            raise RuntimeError(
                "This database is from before sign-in. Run `npm run seed`, which backs it up and rebuilds it."
            )
        migrate(connection)
        if not version:
            sample_data.load(connection, datetime.now())


def reset(database: Database) -> Path | None:
    """Back up, then replace every table with a fresh one holding the sample data.

    The file itself stays, so this works while the app is running. Returns the backup's path.
    """
    if database.path is None:
        raise NotSqlite("DATABASE_URL isn't a SQLite file, so nothing was changed. Only SQLite is ever reset.")
    saved = backup(database.path)
    with database.write() as connection:
        existing = MetaData()
        existing.reflect(connection)
        existing.drop_all(connection)
        migrate(connection)
        sample_data.load(connection, datetime.now())
    return saved


def main() -> None:
    [url] = settings.required("DATABASE_URL")
    database = Database(url)
    try:
        saved = reset(database)
    except NotSqlite as refusal:
        sys.exit(str(refusal))
    finally:
        database.close()
    if saved:
        print(f"Backed up your data to {saved}")
    print(f"Loaded the sample data into {database.path}")


if __name__ == "__main__":
    main()
