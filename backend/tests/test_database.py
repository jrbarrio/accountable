import os
from datetime import UTC, datetime
from pathlib import Path

import pytest
from app import seed
from app.crm import rules, sample_data
from app.crm.tables import activities, contacts, deals, organizations
from app.db import Database, metadata
from app.main import create_app
from fastapi.testclient import TestClient
from sqlalchemy import Column, Integer, MetaData, Table, delete, func, insert, make_url, select, update


@pytest.fixture
def path() -> Path:
    # conftest points this at a temporary folder
    return Path(make_url(os.environ["DATABASE_URL"]).database or "")


def open_database(path) -> Database:
    return Database(f"sqlite:///{path}")


def count(database, table) -> int:
    with database.read() as connection:
        return connection.scalar(select(func.count()).select_from(table))


def names(path) -> list[str]:
    database = open_database(path)
    with database.read() as connection:
        found = list(connection.scalars(select(organizations.c.name)))
    database.close()
    return found


def backups(path):
    return sorted(path.parent.glob("*.backup-*.db"), key=lambda p: p.stat().st_mtime_ns)


def start_app() -> None:
    with TestClient(create_app()):
        pass


def empty(path) -> None:
    database = open_database(path)
    with database.write() as connection:
        for table in reversed(metadata.sorted_tables):
            connection.execute(delete(table))
    database.close()


def rename_all(path, name) -> None:
    database = open_database(path)
    with database.write() as connection:
        connection.execute(update(organizations).values(name=name))
    database.close()


def test_a_new_database_is_filled_with_sample_data(path):
    """R40"""
    start_app()
    assert len(names(path)) == 12


def test_an_emptied_database_stays_empty(path):
    """R40"""
    start_app()
    empty(path)
    start_app()
    assert names(path) == []


def test_data_survives_restarting_the_app(path):
    """R4"""
    start_app()
    database = open_database(path)
    with database.write() as connection:
        connection.execute(insert(organizations).values(name="Kept after restart"))
    database.close()
    start_app()
    assert "Kept after restart" in names(path)


def test_seed_restores_the_sample_data_after_a_dated_backup(path):
    """R40"""
    start_app()
    rename_all(path, "Mine")
    database = open_database(path)
    saved = seed.reset(database)
    database.close()

    assert "Mine" not in names(path)
    assert len(names(path)) == 12
    assert saved is not None
    assert saved.name.startswith(f"accountable.backup-{datetime.now():%Y-%m-%d}-")
    assert set(names(saved)) == {"Mine"}


def test_running_seed_twice_keeps_both_backups(path):
    """R40: even within the same second, and the first still holds the original data."""
    start_app()
    rename_all(path, "Original")
    database = open_database(path)
    first = seed.reset(database)
    second = seed.reset(database)
    database.close()

    assert first != second
    assert len(backups(path)) == 2
    assert set(names(first)) == {"Original"}
    assert "Original" not in names(second)


def test_seed_with_no_database_creates_one_and_no_backup(path):
    """R40"""
    database = open_database(path)
    assert seed.reset(database) is None
    database.close()
    assert len(names(path)) == 12
    assert backups(path) == []


def test_seed_rebuilds_tables_that_are_out_of_date(path):
    """R40: the backup keeps the old data."""
    old = MetaData()
    Table("organizations", old, Column("id", Integer, primary_key=True))
    database = open_database(path)
    with database.write() as connection:
        old.create_all(connection)
        connection.execute(insert(old.tables["organizations"]).values(id=7))
    saved = seed.reset(database)

    assert len(names(path)) == 12
    assert saved is not None
    copy = open_database(saved)
    with copy.read() as connection:
        assert list(connection.scalars(select(old.tables["organizations"].c.id))) == [7]
    database.close()
    copy.close()


def test_a_failed_reset_leaves_the_data_as_it_was(path, monkeypatch):
    start_app()
    rename_all(path, "Mine")

    def fail(connection, now):
        raise RuntimeError("half way")

    monkeypatch.setattr(sample_data, "load", fail)
    database = open_database(path)
    with pytest.raises(RuntimeError):
        seed.reset(database)
    database.close()
    assert set(names(path)) == {"Mine"}


def test_every_constraint_and_index_has_a_name(path):
    for table in metadata.sorted_tables:
        for constraint in table.constraints:
            assert constraint.name, f"{table.name}: {constraint!r}"
        for index in table.indexes:
            assert index.name, f"{table.name}: {index!r}"


@pytest.mark.parametrize(
    "now",
    [
        datetime(2027, 1, 1, 0, 0),
        datetime(2027, 3, 1, 9, 0),
        datetime(2028, 2, 29, 9, 0),
        datetime(2026, 12, 31, 23, 30),
        datetime(2026, 12, 8, 17, 0),
    ],
    ids=["1 January", "1 March", "29 February", "31 December", "an ordinary day"],
)
def test_sample_data_makes_sense_on_any_day(path, now):
    """R40"""
    database = open_database(path)
    with database.write() as connection:
        metadata.create_all(connection)
        sample_data.load(connection, now)
    with database.read() as connection:
        all_deals = connection.execute(select(deals)).mappings().all()
        all_contacts = {c["id"]: c for c in connection.execute(select(contacts)).mappings()}
        log = connection.execute(select(activities)).mappings().all()
    today = now.date()
    by_stage = {s: [d for d in all_deals if d["stage"] == s] for s in rules.STAGES}
    open_deals = [d for d in all_deals if rules.is_open(d["stage"])]

    assert count(database, organizations) == 12
    assert len(all_contacts) == 35
    assert {c["status"] for c in all_contacts.values()} == set(rules.STATUSES)
    assert (len(open_deals), len(by_stage["won"]), len(by_stage["lost"])) == (22, 16, 7)
    assert all(by_stage[s] for s in rules.STAGES)
    assert all(5_000 <= d["value"] <= 100_000 for d in all_deals)
    assert 75 <= len(log) <= 85

    assert all(d["close_date"] <= today for d in by_stage["won"] + by_stage["lost"])
    won_months = {d["close_date"].replace(day=1) for d in by_stage["won"]}
    assert won_months == set(rules.months_ending(today))
    assert sum(rules.is_late(d["stage"], d["close_date"], today) for d in all_deals) == 4

    due = [a["follow_up_date"] for a in log if a["follow_up_date"] and not a["done"]]
    groups = [rules.follow_up_status(d, today) for d in due]
    assert [groups.count(g) for g in ("overdue", "today", "upcoming")] == [3, 2, 6]

    loaded_at = now.astimezone(UTC).replace(tzinfo=None)
    assert all(a["happened_at"] <= loaded_at for a in log)

    # The rules hold: open deals have a contact at their organization, winners are customers,
    # and each stage entry ends where its deal now is.
    assert all(all_contacts[d["contact_id"]]["organization_id"] == d["organization_id"] for d in all_deals)
    assert all(all_contacts[d["contact_id"]]["status"] == "customer" for d in by_stage["won"])
    stages = {d["id"]: d["stage"] for d in all_deals}
    entries = [a for a in log if a["type"] == "stage"]
    assert all(a["description"].endswith(stages[a["deal_id"]].capitalize()) for a in entries)

    # Something can be deleted straight away.
    used_contacts = {d["contact_id"] for d in all_deals} | {a["contact_id"] for a in log}
    assert set(all_contacts) - used_contacts
    assert {d["id"] for d in all_deals} - {a["deal_id"] for a in log}
    database.close()


POSTGRES = "postgresql://postgres.ref:secret@127.0.0.1:1/postgres"  # nothing listens on port 1


def test_seed_refuses_a_database_that_is_not_sqlite():
    """R40: and it is refused before anything connects."""
    with pytest.raises(seed.NotSqlite, match="nothing was changed"):
        seed.reset(Database(POSTGRES))


def test_the_seed_command_says_why_it_refuses(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", POSTGRES)
    with pytest.raises(SystemExit) as stopped:
        seed.main()
    assert "isn't a SQLite file" in str(stopped.value.code)


def test_the_seed_command_needs_only_the_database(path, monkeypatch, capsys):
    monkeypatch.delenv("SUPABASE_URL")
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY")
    seed.main()
    assert "Loaded the sample data" in capsys.readouterr().out
    assert len(names(path)) == 12


@pytest.mark.parametrize("url", ["backend/data/accountable.db", "mysql://someone:secret@host/db", "sqlite://"])
def test_a_database_address_it_cannot_use_is_refused_without_repeating_it(url):
    with pytest.raises(ValueError, match="DATABASE_URL must be") as refused:
        Database(url)
    assert "secret" not in str(refused.value)
