"""Fills a new database, and is `npm run seed`: back up, rebuild and refill."""

from datetime import datetime
from pathlib import Path

from sqlalchemy import MetaData, inspect

from app.crm import sample_data
from app.db import Database, backup, database_path, metadata


def _create_and_load(connection) -> None:
    metadata.create_all(connection)
    sample_data.load(connection, datetime.now())


def fill_if_new(database: Database) -> None:
    """Add the sample data to a database with no tables. An emptied one stays empty."""
    with database.write() as connection:
        if not inspect(connection).get_table_names():
            _create_and_load(connection)


def reset(database: Database) -> Path | None:
    """Back up, then replace every table with a fresh one holding the sample data.

    The file itself stays, so this works while the app is running. Returns the backup's path.
    """
    saved = backup(database.path)
    with database.write() as connection:
        existing = MetaData()
        existing.reflect(connection)
        existing.drop_all(connection)
        _create_and_load(connection)
    return saved


def main() -> None:
    database = Database(database_path())
    saved = reset(database)
    database.close()
    if saved:
        print(f"Backed up your data to {saved}")
    print(f"Loaded the sample data into {database.path}")


if __name__ == "__main__":
    main()
