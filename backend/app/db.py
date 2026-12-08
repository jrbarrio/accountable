"""The database file: its connection, the registry every area's tables join, and backups."""

import os
import sqlite3
import threading
from contextlib import closing, contextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import URL, MetaData, create_engine, event

# Predictable names, so a migration tool can change constraints later.
metadata = MetaData(
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ix": "ix_%(table_name)s_%(column_0_name)s",
    }
)

DEFAULT_PATH = Path(__file__).resolve().parents[1] / "data" / "accountable.db"


def database_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB") or DEFAULT_PATH)


def _enforce_foreign_keys(connection: sqlite3.Connection, _record) -> None:
    connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


class Database:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        # autocommit=False makes every change, tables included, part of a transaction.
        self.engine = create_engine(
            URL.create("sqlite", database=str(path)), connect_args={"autocommit": False}
        )
        event.listen(self.engine, "connect", _enforce_foreign_keys)
        self._writing = threading.Lock()

    def read(self):
        """A connection for reading: `with database.read() as connection:`."""
        return self.engine.connect()

    @contextmanager
    def write(self):
        """One transaction, committed on leaving the block and undone on any error."""
        # One writer at a time, or two overlapping saves can fail with "database is locked".
        with self._writing, self.engine.begin() as connection:
            yield connection

    def close(self) -> None:
        self.engine.dispose()


def backup(path: Path) -> Path | None:
    """Copy the database to a new dated file beside it. No existing file is ever overwritten."""
    if not path.exists():
        return None
    stamp = datetime.now().strftime("%Y-%m-%d-%H%M%S")
    number = 1
    while True:
        extra = f"-{number}" if number > 1 else ""
        target = path.with_name(f"{path.stem}.backup-{stamp}{extra}{path.suffix}")
        try:
            target.touch(exist_ok=False)
            break
        except FileExistsError:
            number += 1
    with closing(sqlite3.connect(path)) as source, closing(sqlite3.connect(target)) as copy:
        source.backup(copy)
    return target


def _database_of(request: Request) -> Database:
    return request.app.state.database


# A route takes `database: DatabaseDep` to reach the running app's database.
DatabaseDep = Annotated[Database, Depends(_database_of)]
