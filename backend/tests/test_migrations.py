"""The tables are made and changed by migrations (R40, R50)."""

import io
import os
import re

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from app import seed
from app.crm import sample_data
from app.crm.tables import deals, organizations
from app.db import Database, metadata
from app.main import create_app
from fastapi.testclient import TestClient
from sqlalchemy import Column, Integer, MetaData, String, Table, column, delete, insert, inspect, select, table, update

SUPABASE = "postgresql://postgres.abcdefgh:pa%40ss@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
VERSION = table("alembic_version", column("version_num"))


@pytest.fixture
def database():
    database = Database(os.environ["DATABASE_URL"])
    yield database
    database.close()


def migrate(database) -> None:
    with database.write() as connection:
        seed.migrate(connection)


def start_app() -> None:
    with TestClient(create_app()):
        pass


def tables_in(database) -> set[str]:
    with database.read() as connection:
        return set(inspect(connection).get_table_names())


def described(database) -> dict:
    """Everything about the app's tables that SQLite can say back."""
    with database.read() as connection:
        found = inspect(connection)
        return {
            name: (
                [(c["name"], str(c["type"]), c["nullable"], c["default"]) for c in found.get_columns(name)],
                found.get_pk_constraint(name),
                sorted(found.get_foreign_keys(name), key=str),
                sorted(found.get_indexes(name), key=str),
                sorted(found.get_check_constraints(name), key=str),
            )
            for name in metadata.tables
        }


def test_the_migrations_make_the_tables_the_app_describes(database, tmp_path):
    migrate(database)
    wanted = Database(f"sqlite:///{tmp_path / 'wanted.db'}")
    with wanted.write() as connection:
        metadata.create_all(connection)

    assert described(database) == described(wanted)
    with database.read() as connection:
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []
    wanted.close()


def test_a_deleted_id_is_not_used_again(database):
    migrate(database)
    with database.write() as connection:
        [first] = connection.execute(insert(organizations).values(name="First", notes="")).inserted_primary_key
        connection.execute(delete(organizations))
        [second] = connection.execute(insert(organizations).values(name="Second", notes="")).inserted_primary_key
    assert second > first


def postgres_sql() -> str:
    written = io.StringIO()
    config = seed.migrations()
    config.output_buffer = written
    command.upgrade(config, "head", sql=True)
    return written.getvalue()


def test_on_postgres_every_table_has_row_level_security_on():
    sql = postgres_sql()
    created = re.findall(r"CREATE TABLE (\w+)", sql)

    assert set(created) == {"alembic_version", *metadata.tables}
    for name in created:
        assert f"ALTER TABLE {name} ENABLE ROW LEVEL SECURITY;" in sql
    # No policies, so nothing but the tables' owner reads or writes them
    assert "CREATE POLICY" not in sql


def test_on_postgres_ids_and_deal_values_are_64_bit():
    sql = postgres_sql()
    assert sql.count("id BIGSERIAL NOT NULL") == len(metadata.tables)
    assert "value BIGINT NOT NULL" in sql

    # And an id is looked up as one, or a large id would fail in the database
    postgres = Database(SUPABASE)
    query = select(deals).where(deals.c.id == 2**40).compile(dialect=postgres.engine.dialect)
    assert "deals.id = %(id_1)s::BIGINT" in str(query)


@pytest.mark.parametrize("scheme", ["postgresql://", "postgres://"])
def test_supabases_connection_string_is_accepted_as_pasted(scheme):
    database = Database(SUPABASE.replace("postgresql://", scheme))
    url = database.engine.url
    assert (url.drivername, url.password, url.port) == ("postgresql+psycopg", "pa@ss", 5432)
    assert database.path is None


def make_database_from_before_sign_in(database) -> None:
    old = MetaData()
    organizations_then = Table("organizations", old, Column("id", Integer, primary_key=True), Column("name", String))
    with database.write() as connection:
        old.create_all(connection)
        connection.execute(insert(organizations_then).values(name="Mine"))


def test_a_database_from_before_sign_in_stops_the_app(database):
    make_database_from_before_sign_in(database)
    with pytest.raises(RuntimeError, match="npm run seed"):
        start_app()
    assert tables_in(database) == {"organizations"}


def test_seed_rebuilds_a_database_from_before_sign_in_after_backing_it_up(database):
    make_database_from_before_sign_in(database)

    saved = seed.reset(database)
    start_app()

    assert saved is not None
    before = Database(f"sqlite:///{saved}")
    with before.read() as connection:
        assert list(connection.scalars(select(organizations.c.name))) == ["Mine"]
    before.close()
    with database.read() as connection:
        assert len(connection.scalars(select(organizations.c.name)).all()) == 12


def test_a_newer_database_is_left_alone(database):
    migrate(database)
    with database.write() as connection:
        connection.execute(update(VERSION).values(version_num="9999"))

    start_app()

    with database.read() as connection:
        assert connection.scalar(select(VERSION.c.version_num)) == "9999"
        assert connection.execute(select(organizations)).all() == []  # no sample data either


def test_a_start_that_fails_part_way_leaves_the_database_as_it_was(database, monkeypatch):
    def fail(connection, now):
        raise RuntimeError("half way")

    monkeypatch.setattr(sample_data, "load", fail)
    with pytest.raises(RuntimeError, match="half way"):
        start_app()
    assert tables_in(database) == set()
