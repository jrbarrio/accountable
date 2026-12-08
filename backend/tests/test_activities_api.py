import pytest


@pytest.fixture
def jane(records):
    return records.contact(records.organization())


@pytest.fixture
def deal(records, jane):
    return records.deal(jane)


BODY = {"type": "call", "description": "Talked", "happened_at": "2026-12-08T09:00:00Z"}


def test_an_activity_goes_on_a_contact_or_a_deal(client, records, jane, deal):
    """R29"""
    assert records.activity(contact=jane)["contact_name"] == "Jane Okafor"
    assert records.activity(deal=deal)["deal_name"] == "Website rebuild"
    both = BODY | {"contact_id": jane["id"], "deal_id": deal["id"]}
    assert client.post("/api/activities", json=both).status_code == 422
    assert client.post("/api/activities", json=BODY).status_code == 422
    assert client.post("/api/activities", json=BODY | {"deal_id": 999}).status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"description": "  "},
        {"type": "stage"},  # only the app writes stage entries
        {"happened_at": "2026-12-08T12:05:00Z"},  # five minutes ahead
        {"happened_at": "2026-12-08T09:00:00"},  # no time zone
    ],
)
def test_activity_values_are_checked(client, jane, change):
    """R29"""
    body = BODY | {"contact_id": jane["id"]} | change
    assert client.post("/api/activities", json=body).status_code == 422


def test_a_time_is_kept_whatever_zone_it_is_sent_in(records, jane):
    logged = records.activity(contact=jane, happened_at="2026-12-08T06:30:00-05:00")
    assert logged["happened_at"] == "2026-12-08T11:30:00Z"


def test_timelines_are_newest_first_and_a_contacts_includes_their_deals(
    records, jane, deal
):
    """R30"""
    records.activity(contact=jane, description="Oldest", happened_at="2026-12-01T10:00:00Z")
    records.activity(deal=deal, description="Newest", happened_at="2026-12-06T10:00:00Z")
    records.activity(contact=jane, description="Middle", happened_at="2026-12-03T10:00:00Z")
    sam = records.contact({"id": jane["organization_id"]}, "Sam")
    records.activity(contact=sam, description="Someone else")

    timeline = records.get("contacts", jane)["activities"]

    assert [a["description"] for a in timeline] == ["Newest", "Middle", "Oldest"]
    assert [a["deal_name"] for a in timeline] == ["Website rebuild", None, None]
    assert [a["description"] for a in records.get("deals", deal)["activities"]] == ["Newest"]


def test_activities_can_be_edited_and_deleted(client, records, jane):
    """R31"""
    logged = records.activity(contact=jane)
    change = BODY | {"type": "email", "description": "Sent the quote"}
    edited = client.put(f"/api/activities/{logged['id']}", json=change)
    assert (edited.json()["type"], edited.json()["description"]) == ("email", "Sent the quote")

    assert client.delete(f"/api/activities/{logged['id']}").status_code == 204
    assert records.get("contacts", jane)["activities"] == []
    assert client.delete(f"/api/activities/{logged['id']}").status_code == 404


def test_stage_entries_can_only_be_deleted(client, records, deal):
    """R31"""
    records.move(deal, "qualified")
    [entry] = records.get("deals", deal)["activities"]
    response = client.put(f"/api/activities/{entry['id']}", json=BODY)
    assert response.status_code == 409
    assert response.json()["detail"] == "Stage entries can't be edited. You can delete them."
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204


def test_a_follow_up_can_be_done_and_not_done(client, records, jane):
    """R32"""
    logged = records.activity(contact=jane, follow_up_date="2026-12-07")
    assert (logged["follow_up_status"], logged["done"]) == ("overdue", False)
    path = f"/api/activities/{logged['id']}/done"

    assert client.put(path, json={"done": True}).json()["done"] is True
    assert client.get("/api/dashboard").json()["follow_ups"] == []
    assert client.put(path, json={"done": False}).json()["done"] is False
    assert len(client.get("/api/dashboard").json()["follow_ups"]) == 1


def test_a_new_follow_up_date_is_not_done(client, records, jane):
    """R32"""
    logged = records.activity(contact=jane, follow_up_date="2026-12-07")
    client.put(f"/api/activities/{logged['id']}/done", json={"done": True})
    same = BODY | {"follow_up_date": "2026-12-07"}
    assert client.put(f"/api/activities/{logged['id']}", json=same).json()["done"] is True
    later = BODY | {"follow_up_date": "2026-12-20"}
    assert client.put(f"/api/activities/{logged['id']}", json=later).json()["done"] is False


def test_only_an_activity_with_a_follow_up_can_be_done(client, records, jane):
    logged = records.activity(contact=jane)
    path = f"/api/activities/{logged['id']}/done"
    assert client.put(path, json={"done": True}).status_code == 422
