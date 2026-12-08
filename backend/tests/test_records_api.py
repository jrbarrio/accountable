import pytest
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError

from app.crm.tables import contacts, deals, organizations
from app.db import Database, database_path


def test_an_organization_needs_only_a_name(client):
    """R11"""
    assert client.post("/api/organizations", json={"name": "Acme"}).status_code == 201
    assert client.post("/api/organizations", json={"name": "   "}).status_code == 422
    assert client.post("/api/organizations", json={"website": "x.example"}).status_code == 422


def test_organization_fields_are_saved_and_edited(client, records):
    """R11"""
    acme = records.organization(
        "Acme", website="acme.example", industry="Retail", notes="Net 30"
    )
    body = {"name": "Acme Ltd", "website": "", "industry": "Wholesale", "notes": ""}
    assert client.put(f"/api/organizations/{acme['id']}", json=body).status_code == 200
    saved = records.get("organizations", acme)
    assert (saved["name"], saved["industry"], saved["website"]) == ("Acme Ltd", "Wholesale", "")


@pytest.mark.parametrize("missing", ["name", "organization_id", "status"])
def test_a_contact_needs_a_name_organization_and_status(client, records, missing):
    """R12"""
    body = {"name": "Jane", "organization_id": records.organization()["id"], "status": "lead"}
    del body[missing]
    assert client.post("/api/contacts", json=body).status_code == 422


def test_a_contact_needs_a_real_organization_and_status(client, records):
    """R12"""
    organization = records.organization()
    unknown = {"name": "Jane", "organization_id": 999, "status": "lead"}
    assert client.post("/api/contacts", json=unknown).status_code == 404
    wrong = {"name": "Jane", "organization_id": organization["id"], "status": "prospect"}
    assert client.post("/api/contacts", json=wrong).status_code == 422


def move_contact(client, contact, organization):
    body = {"organization_id": organization["id"], "name": contact["name"], "status": "lead"}
    return client.put(f"/api/contacts/{contact['id']}", json=body)


def test_a_contact_cannot_change_organization_with_open_deals(client, records):
    """R15"""
    jane = records.contact(records.organization())
    records.deal(jane, "One")
    records.deal(jane, "Two", stage="negotiation")
    contoso = records.organization("Contoso")

    response = move_contact(client, jane, contoso)

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Jane Okafor is the main contact on 2 open deals. Give those deals another contact first."
    )
    assert records.get("contacts", jane)["organization_name"] == "Northwind Logistics"


def test_a_contact_with_only_closed_deals_can_move(client, records):
    """R15"""
    jane = records.contact(records.organization())
    records.deal(jane, "Won work", stage="won")
    records.deal(jane, "Lost work", stage="lost")
    contoso = records.organization("Contoso")

    assert move_contact(client, jane, contoso).status_code == 200
    assert records.get("contacts", jane)["organization_name"] == "Contoso"


def refused(response, sentence):
    assert response.status_code == 409
    assert response.json()["detail"] == sentence


def test_an_organization_with_contacts_and_deals_cannot_be_deleted(client, records):
    """R18"""
    northwind = records.organization()
    jane = records.contact(northwind)
    for name in ("Sam", "Alex"):
        records.contact(northwind, name)
    records.deal(jane, "One")
    records.deal(jane, "Two")
    sentence = (
        "Northwind Logistics can't be deleted yet. It has 3 contacts and 2 deals. "
        "Move or delete them first."
    )

    refused(client.delete(f"/api/organizations/{northwind['id']}"), sentence)
    assert records.get("organizations", northwind)["delete_refusal"] == sentence


def test_a_contact_with_deals_or_activities_cannot_be_deleted(client, records):
    """R18"""
    northwind = records.organization()
    jane = records.contact(northwind)
    sam = records.contact(northwind, "Sam")
    records.deal(jane)
    records.activity(contact=sam)

    refused(
        client.delete(f"/api/contacts/{jane['id']}"),
        "Jane Okafor can't be deleted yet. They have 1 deal. Move or delete that first.",
    )
    refused(
        client.delete(f"/api/contacts/{sam['id']}"),
        "Sam can't be deleted yet. They have 1 activity. Delete that first.",
    )


def test_a_deal_with_activities_cannot_be_deleted(client, records):
    """R18: stage entries count, and must be deleted first."""
    deal = records.deal(records.contact(records.organization()))
    records.move(deal, "qualified")
    records.activity(deal=deal)

    refused(
        client.delete(f"/api/deals/{deal['id']}"),
        "Website rebuild can't be deleted yet. It has 2 activities. Delete them first.",
    )
    for activity in records.get("deals", deal)["activities"]:
        assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204


def test_records_with_nothing_linked_can_be_deleted(client, records):
    """R18"""
    northwind = records.organization()
    jane = records.contact(northwind)
    deal = records.deal(jane)
    assert records.get("deals", deal)["delete_refusal"] is None

    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.delete(f"/api/contacts/{jane['id']}").status_code == 204
    assert client.delete(f"/api/organizations/{northwind['id']}").status_code == 204
    assert client.get("/api/organizations").json() == []
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404


def test_a_deleted_record_id_is_not_used_again(client, records):
    first = records.organization("First")
    client.delete(f"/api/organizations/{first['id']}")
    assert records.organization("Second")["id"] != first["id"]


@pytest.mark.parametrize("table", [organizations, contacts])
def test_the_database_itself_refuses_to_orphan_a_record(records, table):
    """R18"""
    records.deal(records.contact(records.organization()))
    database = Database(database_path())
    with pytest.raises(IntegrityError), database.write() as connection:
        connection.execute(delete(table))
    database.close()


def test_the_database_refuses_to_delete_a_deal_with_activities(records):
    """R18"""
    records.activity(deal=records.deal(records.contact(records.organization())))
    database = Database(database_path())
    with pytest.raises(IntegrityError), database.write() as connection:
        connection.execute(delete(deals))
    database.close()


def test_record_pages_get_their_linked_records(client, records):
    """R16"""
    northwind = records.organization()
    jane = records.contact(northwind)
    deal = records.deal(jane, value=20_000)
    records.activity(deal=deal)
    records.deal(jane, "Old work", stage="won", value=5_000)

    organization = records.get("organizations", northwind)
    assert [c["name"] for c in organization["contacts"]] == ["Jane Okafor"]
    assert [d["name"] for d in organization["deals"]] == ["Website rebuild", "Old work"]

    contact = records.get("contacts", jane)
    assert contact["organization_name"] == "Northwind Logistics"
    assert len(contact["deals"]) == 2
    assert [a["deal_name"] for a in contact["activities"]] == ["Website rebuild"]

    detail = records.get("deals", deal)
    assert (detail["organization_name"], detail["contact_name"]) == (
        "Northwind Logistics",
        "Jane Okafor",
    )
    assert len(detail["activities"]) == 1

    [row] = client.get("/api/organizations").json()
    assert (row["contact_count"], row["open_deals"], row["open_value"]) == (1, 1, 20_000)


def test_the_contacts_list_names_each_organization(client, records):
    northwind = records.organization()
    records.contact(northwind, "zoe")
    records.contact(northwind, "Adam", email="adam@northwind.example", status="customer")

    people = client.get("/api/contacts").json()

    assert [p["name"] for p in people] == ["Adam", "zoe"]  # by name, whatever the case
    assert {p["organization_name"] for p in people} == {"Northwind Logistics"}
    assert (people[0]["email"], people[0]["status"]) == ("adam@northwind.example", "customer")
