"""Who added each record and who last changed it (R45)."""

import pytest
from app.main import create_app
from conftest import PERSON
from fastapi.testclient import TestClient

SAM = "sam.lee@acme.example"
BY_JANE = (PERSON, PERSON)
CHANGED_BY_SAM = (PERSON, SAM)


def who(record: dict) -> tuple[str | None, str | None]:
    return record["added_by"], record["changed_by"]


@pytest.fixture
def jane(records):
    """A contact, added by Jane as is everything here until someone else signs in."""
    return records.contact(records.organization())


@pytest.fixture
def deal(records, jane):
    return records.deal(jane)


def test_adding_a_record_sets_both_from_the_token(records, jane, deal):
    assert who(records.get("organizations", {"id": jane["organization_id"]})) == BY_JANE
    assert who(jane) == BY_JANE
    assert who(deal) == BY_JANE
    assert who(records.activity(jane)) == BY_JANE


def test_the_lists_and_the_dashboard_say_who_too(client, records, jane, deal):
    records.activity(deal=deal)
    for path in ("organizations", "contacts", "deals"):
        assert who(client.get(f"/api/{path}").json()[0]) == BY_JANE
    assert who(client.get("/api/dashboard").json()["recent"][0]) == BY_JANE


@pytest.mark.parametrize("field", ["added_by", "changed_by"])
def test_a_request_cannot_say_who_it_is_from(client, records, jane, field):
    activity = {"type": "note", "description": "x", "happened_at": "2026-12-01T10:00:00Z", "contact_id": jane["id"]}
    assert client.post("/api/organizations", json={"name": "x", field: SAM}).status_code == 422
    assert client.post("/api/activities", json=activity | {field: SAM}).status_code == 422


def test_editing_sets_only_who_last_changed(client, records, jane, deal, sign_in_as):
    activity = records.activity(jane)
    sign_in_as(SAM)

    organization = client.put(f"/api/organizations/{jane['organization_id']}", json={"name": "Renamed"})
    contact = client.put(
        f"/api/contacts/{jane['id']}",
        json={"organization_id": jane["organization_id"], "name": "Jane Okafor", "status": "lead"},
    )
    edited = records.edit_deal(deal, name="Renamed")
    logged = client.put(
        f"/api/activities/{activity['id']}",
        json={"type": "note", "description": "Rewritten", "happened_at": "2026-12-01T10:00:00Z"},
    )

    for response in (organization, contact, edited, logged):
        assert who(response.json()) == CHANGED_BY_SAM, response.url


def test_ticking_a_follow_up_sets_only_who_last_changed(client, records, jane, sign_in_as):
    activity = records.activity(jane, follow_up_date="2026-12-10")
    sign_in_as(SAM)
    done = client.put(f"/api/activities/{activity['id']}/done", json={"done": True}).json()
    assert who(done) == CHANGED_BY_SAM


def test_moving_a_deal_sets_who_changed_it_and_who_added_the_stage_entry(records, deal, sign_in_as):
    sign_in_as(SAM)
    assert who(records.move(deal, "qualified").json()) == CHANGED_BY_SAM
    [entry] = records.get("deals", deal)["activities"]
    assert (entry["type"], who(entry)) == ("stage", (SAM, SAM))


def test_changing_stage_in_the_form_adds_the_stage_entry_too(records, deal, sign_in_as):
    sign_in_as(SAM)
    records.edit_deal(deal, stage="proposal")
    [entry] = records.get("deals", deal)["activities"]
    assert who(entry) == (SAM, SAM)


def win_by_drag(records, jane):
    records.move(records.deal(jane), "won")


def win_in_the_form(records, jane):
    records.edit_deal(records.deal(jane), stage="won", close_date="2026-12-08")


@pytest.mark.parametrize("win", [win_by_drag, win_in_the_form])
def test_a_win_that_makes_a_customer_marks_the_contact(records, jane, sign_in_as, win):
    sign_in_as(SAM)
    win(records, jane)
    contact = records.get("contacts", jane)
    assert (contact["status"], who(contact)) == ("customer", (PERSON, SAM))


def test_a_deal_added_as_won_marks_the_contact(records, jane, sign_in_as):
    sign_in_as(SAM)
    records.deal(jane, stage="won")
    assert who(records.get("contacts", jane)) == CHANGED_BY_SAM


def test_a_win_for_a_customer_leaves_the_contact_alone(records, sign_in_as):
    customer = records.contact(records.organization(), status="customer")
    sign_in_as(SAM)
    win_by_drag(records, customer)
    assert who(records.get("contacts", customer)) == BY_JANE


def test_reordering_within_a_column_changes_nobody(client, records, jane, sign_in_as):
    first = records.deal(jane, "First")
    records.deal(jane, "Second")  # new cards go to the top, so this one is above First
    sign_in_as(SAM)

    assert records.move(first, "new", position=0).status_code == 200

    deals = client.get("/api/deals").json()
    assert [d["name"] for d in deals] == ["First", "Second"]
    assert [who(d) for d in deals] == [BY_JANE, BY_JANE]


def test_the_sample_data_was_added_by_nobody(token):
    headers = {"Authorization": f"Bearer {token()}"}
    with TestClient(create_app(), base_url="http://localhost", headers=headers) as client:
        records = [
            *client.get("/api/organizations").json(),
            *client.get("/api/contacts").json(),
            *client.get("/api/deals").json(),
            *client.get("/api/dashboard").json()["recent"],
        ]
    assert len(records) > 90
    assert {who(record) for record in records} == {(None, None)}
