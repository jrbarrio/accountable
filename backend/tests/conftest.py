from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.crm import rules
from app.db import Database, database_path, metadata
from app.main import create_app

# Fixed, so late deals, follow-ups and months don't depend on when the tests run.
TODAY = date(2026, 12, 8)
NOW = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch):
    # Never the real database, whatever a test forgets.
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "accountable.db"))
    monkeypatch.setattr(rules, "today", lambda: TODAY)
    monkeypatch.setattr(rules, "now", lambda: NOW)


@pytest.fixture
def client():
    """The API over a database with tables and no records."""
    database = Database(database_path())
    with database.write() as connection:
        metadata.create_all(connection)
    database.close()
    with TestClient(create_app(), base_url="http://localhost") as client:
        yield client


class Records:
    """Adds records through the API, with sensible values for what a test doesn't care about."""

    def __init__(self, client):
        self.client = client

    def _add(self, path, body):
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Northwind Logistics", **fields):
        return self._add("/api/organizations", {"name": name, **fields})

    def contact(self, organization, name="Jane Okafor", status="lead", **fields):
        return self._add(
            "/api/contacts",
            {"organization_id": organization["id"], "name": name, "status": status, **fields},
        )

    def deal(self, contact, name="Website rebuild", stage="new", **fields):
        body = {
            "name": name,
            "organization_id": contact["organization_id"],
            "contact_id": contact["id"],
            "stage": stage,
            "value": 10_000,
            "probability": rules.USUAL_PROBABILITY[stage],
            "close_date": "2027-01-15" if rules.is_open(stage) else "2026-12-01",
        }
        return self._add("/api/deals", body | fields)

    def activity(self, contact=None, deal=None, description="Talked it over", **fields):
        body = {
            "type": "call",
            "description": description,
            "happened_at": "2026-12-07T10:00:00Z",
        }
        if contact:
            body["contact_id"] = contact["id"]
        if deal:
            body["deal_id"] = deal["id"]
        return self._add("/api/activities", body | fields)

    def get(self, kind, record):
        return self.client.get(f"/api/{kind}/{record['id']}").json()

    def move(self, deal, stage, position=0):
        return self.client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": position}
        )

    def edit_deal(self, deal, **changes):
        """The edit form: the deal's own values with some changed."""
        current = self.get("deals", deal)
        kept = ("name", "organization_id", "contact_id", "stage", "value")
        body = {key: current[key] for key in kept} | changes
        return self.client.put(f"/api/deals/{deal['id']}", json=body)


@pytest.fixture
def records(client):
    return Records(client)
