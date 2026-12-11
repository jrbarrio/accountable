"""The database: its connection, the registry every area's tables join, and backups."""

import sqlite3
import threading
from contextlib import closing, contextmanager
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import URL, MetaData, create_engine, event, func, make_url, select
from sqlalchemy.exc import ArgumentError

# Predictable names, so a migration can change constraints later.
metadata = MetaData(
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ix": "ix_%(table_name)s_%(column_0_name)s",
    }
)

# The Postgres lock every running copy of the app takes before a save. Any number, as long as they agree.
SAVING_LOCK = 0x4143434F554E54


def _enforce_foreign_keys(connection: sqlite3.Connection, _record) -> None:
    connection.setconfig(sqlite3.SQLITE_DBCONFIG_ENABLE_FKEY, True)


def _parsed(url: str) -> URL:
    # SQLAlchemy's own error would repeat the whole address, password included
    try:
        parsed = make_url(url)
    except (ArgumentError, ValueError):
        parsed = None
    if parsed is None or parsed.get_backend_name() not in ("sqlite", "postgres", "postgresql") or not parsed.database:
        raise ValueError("DATABASE_URL must be a Postgres connection string, or sqlite:/// and a file's path.")
    return parsed


def _sqlite_engine(url: URL, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    # autocommit=False makes every change, tables included, part of a transaction.
    engine = create_engine(url, connect_args={"autocommit": False})
    event.listen(engine, "connect", _enforce_foreign_keys)
    return engine


def _postgres_engine(url: URL):
    return create_engine(
        # Supabase shows postgresql://, which SQLAlchemy would read as another driver
        url.set(drivername="postgresql+psycopg"),
        # Supabase's pooler has few connections to share, and may drop one that sits idle
        pool_size=5,
        max_overflow=0,
        pool_pre_ping=True,
        connect_args={"connect_timeout": 10},
    )


class Database:
    def __init__(self, url: str):
        parsed = _parsed(url)
        # The file, for a SQLite database
        self.path = Path(parsed.database or "") if parsed.get_backend_name() == "sqlite" else None
        self.engine = _sqlite_engine(parsed, self.path) if self.path else _postgres_engine(parsed)
        self._writing = threading.Lock()

    def read(self):
        """A connection for reading: `with database.read() as connection:`."""
        return self.engine.connect()

    @contextmanager
    def write(self):
        """One transaction, committed on leaving the block and undone on any error."""
        # One save at a time, so a rule that was checked still holds when its save finishes. SQLite also
        # fails with "database is locked" when two overlap.
        with self._writing, self.engine.begin() as connection:
            if self.path is None:
                # The same across every copy of the app, and held until the transaction ends
                connection.execute(select(func.pg_advisory_xact_lock(SAVING_LOCK)))
            yield connection

    def close(self) -> None:
        self.engine.dispose()


def backup(path: Path) -> Path | None:
    """Copy a SQLite database to a new dated file beside it. No existing file is ever overwritten."""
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
