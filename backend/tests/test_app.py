"""What holds for the whole API, whichever record is asked for."""

import pytest
from app.db import Database
from app.main import create_app
from fastapi.testclient import TestClient
from sqlalchemy.exc import OperationalError

TOO_BIG = 10**20  # more than SQLite's integers hold
UNREACHABLE = "postgresql://postgres.ref:secret@127.0.0.1:1/postgres"  # nothing listens on port 1

ORGANIZATION = {"name": "x"}
CONTACT = {"name": "x", "status": "lead", "organization_id": 1}
DEAL = {
    "name": "x",
    "organization_id": 1,
    "contact_id": 1,
    "stage": "new",
    "value": 1,
    "probability": 1,
    "close_date": "2027-01-01",
}
ACTIVITY = {"type": "note", "description": "x", "happened_at": "2026-12-01T10:00:00Z"}


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8000"])
def test_the_api_answers_to_this_computer(client, host):
    assert client.get("/api/organizations", headers={"host": host}).status_code == 200


@pytest.mark.parametrize("host", ["attacker.example:8000", "localhost.attacker.example"])
def test_the_api_refuses_any_other_host_name(client, host):
    """A website can point its own name at this computer (DNS rebinding)."""
    headers = {"host": host}
    assert client.get("/api/contacts", headers=headers).status_code == 400
    written = client.post("/api/organizations", headers=headers, json=ORGANIZATION)
    assert written.status_code == 400
    assert client.get("/api/organizations").json() == []


def test_on_render_the_api_answers_to_its_onrender_name_too(token, monkeypatch):
    """R49"""
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable-x1.onrender.com")
    headers = {"Authorization": f"Bearer {token()}"}
    with TestClient(create_app(), base_url="https://accountable-x1.onrender.com", headers=headers) as client:
        assert client.get("/api/organizations").status_code == 200
        assert client.get("/api/organizations", headers={"host": "localhost"}).status_code == 200
        assert client.get("/api/organizations", headers={"host": "someone-else.onrender.com"}).status_code == 400


@pytest.mark.parametrize(
    "method, path, body", [("GET", "/api/dashboard", None), ("POST", "/api/organizations", ORGANIZATION)]
)
def test_an_unreachable_database_is_said_to_be_unreachable(client, method, path, body):
    client.app.state.database = Database(UNREACHABLE)
    response = client.request(method, path, json=body)
    assert (response.status_code, response.json()) == (
        503,
        {"detail": "Couldn't reach the database. Try again shortly."},
    )


def test_the_app_stops_when_the_database_cannot_be_reached_at_the_start(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", UNREACHABLE)
    with pytest.raises(OperationalError), TestClient(create_app()):
        pass


NUL = "a\x00b"


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("POST", "/api/organizations", {"name": NUL}),
        ("PUT", "/api/organizations/1", {"name": "x", "notes": NUL}),
        ("POST", "/api/contacts", CONTACT | {"email": NUL}),
        ("POST", "/api/deals", DEAL | {"name": NUL}),
        ("POST", "/api/activities", ACTIVITY | {"contact_id": 1, "description": NUL}),
    ],
)
def test_text_that_postgres_cannot_hold_is_invalid_input(client, records, method, path, body):
    records.contact(records.organization())
    assert client.request(method, path, json=body).status_code == 422


@pytest.mark.parametrize("page", ["/docs", "/redoc", "/openapi.json"])
def test_there_are_no_documentation_pages(client, page):
    """They would run scripts from the internet at the same address as the data."""
    assert client.get(page).status_code == 404


@pytest.mark.parametrize(
    "body",
    [
        rb'{"name": "\ud800"}',  # half of a two-part character, such as an emoji
        rb'{"name": "x", "\ud800": 1}',  # the same, as a field's name
        b'{"name": NaN}',
    ],
)
def test_input_that_cannot_be_written_back_is_invalid_input(client, body):
    """The reply to bad input must not fail on the input itself."""
    headers = {"content-type": "application/json"}
    assert client.post("/api/organizations", content=body, headers=headers).status_code == 422
    assert client.get("/api/organizations").json() == []


LOGGED = ACTIVITY | {"contact_id": 1}


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("POST", "/api/deals", DEAL | {"close_date": "0027-12-15"}),
        ("PUT", "/api/deals/1", DEAL | {"close_date": "1899-12-31"}),
        ("POST", "/api/activities", LOGGED | {"follow_up_date": "1899-12-31"}),
        ("POST", "/api/activities", LOGGED | {"happened_at": "1899-12-31T10:00:00Z"}),
        # In UTC this is before the calendar starts
        ("POST", "/api/activities", LOGGED | {"happened_at": "0001-01-01T00:00:00+01:00"}),
        ("PUT", "/api/activities/1", ACTIVITY | {"follow_up_date": "0027-12-15"}),
        ("PUT", "/api/activities/1", ACTIVITY | {"happened_at": "0027-12-15T10:00:00Z"}),
    ],
)
def test_a_date_before_1900_is_invalid_input(client, records, method, path, body):
    contact = records.contact(records.organization())
    records.deal(contact)
    records.activity(contact)
    assert client.request(method, path, json=body).status_code == 422


def test_dates_in_1900_are_accepted(client, records):
    contact = records.contact(records.organization())
    records.deal(contact, close_date="1900-01-01")
    records.activity(contact, happened_at="1900-01-01T00:00:00Z", follow_up_date="1900-01-01")


@pytest.mark.parametrize(
    "method, path, body",
    [
        *[("GET", f"/api/{kind}/{TOO_BIG}", None) for kind in ("organizations", "contacts", "deals")],
        ("GET", f"/api/deals/{-TOO_BIG}", None),
        ("PUT", f"/api/organizations/{TOO_BIG}", ORGANIZATION),
        ("PUT", f"/api/contacts/{TOO_BIG}", CONTACT),
        ("PUT", f"/api/deals/{TOO_BIG}", DEAL),
        ("PUT", f"/api/activities/{TOO_BIG}", ACTIVITY),
        ("PUT", f"/api/activities/{TOO_BIG}/done", {"done": True}),
        ("POST", f"/api/deals/{TOO_BIG}/move", {"stage": "new", "position": 0}),
        *[("DELETE", f"/api/{kind}/{TOO_BIG}", None) for kind in ("organizations", "contacts", "deals", "activities")],
        ("POST", "/api/contacts", CONTACT | {"organization_id": TOO_BIG}),
        ("POST", "/api/deals", DEAL | {"organization_id": TOO_BIG}),
        ("POST", "/api/deals", DEAL | {"contact_id": TOO_BIG}),
        ("POST", "/api/activities", ACTIVITY | {"contact_id": TOO_BIG}),
        ("POST", "/api/activities", ACTIVITY | {"deal_id": TOO_BIG}),
    ],
)
def test_an_id_too_big_for_the_database_is_invalid_input(client, records, method, path, body):
    records.contact(records.organization())  # so that id 1 exists
    assert client.request(method, path, json=body).status_code == 422
