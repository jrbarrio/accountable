import pytest


def search(client, typed: str) -> dict:
    response = client.get("/api/search", params={"q": typed})
    assert response.status_code == 200, response.text
    return response.json()


def names(results: dict, kind: str) -> list[str]:
    return [match["name"] for match in results[kind]["matches"]]


@pytest.fixture
def war(records):
    """One record of each kind with "war" somewhere in its name."""
    organization = records.organization("Tideway Software", industry="Software")
    contact = records.contact(organization, name="Helen Ward")
    deal = records.deal(contact, name="Warehouse process review", stage="proposal")
    return organization, contact, deal


def test_each_kind_is_found_with_its_second_line(client, war):
    organization, contact, deal = war

    assert search(client, "war") == {
        "organizations": {
            "total": 1,
            "matches": [{"id": organization["id"], "name": "Tideway Software", "industry": "Software"}],
        },
        "contacts": {
            "total": 1,
            "matches": [{"id": contact["id"], "name": "Helen Ward", "organization_name": "Tideway Software"}],
        },
        "deals": {
            "total": 1,
            "matches": [
                {
                    "id": deal["id"],
                    "name": "Warehouse process review",
                    "organization_name": "Tideway Software",
                    "stage": "proposal",
                }
            ],
        },
    }


@pytest.mark.parametrize("typed", ["north", "WIND LOG", "stics", "  Wind  "])
def test_the_text_can_be_anywhere_in_a_name_in_any_case_and_spaces_are_trimmed(client, records, typed):
    records.organization("Northwind Logistics")

    assert names(search(client, typed), "organizations") == ["Northwind Logistics"]


@pytest.mark.parametrize("name, typed", [("Ångström Øl", "ångSTRÖM øL"), ("Straße Works", "STRASSE")])
def test_case_is_ignored_beyond_a_to_z(client, records, name, typed):
    records.organization(name)

    assert names(search(client, typed), "organizations") == [name]


def test_up_to_five_of_each_kind_in_name_order_with_how_many_there_are(client, records):
    # Added out of order, and in both cases, so neither the order added nor the capitals decide
    for word in ("golf", "Bravo", "echo", "Alpha", "delta", "Foxtrot", "charlie"):
        organization = records.organization(f"{word} works")
        contact = records.contact(organization, name=f"{word} workman")
        records.deal(contact, name=f"{word} workshop")

    results = search(client, "work")

    first_five = ["Alpha", "Bravo", "charlie", "delta", "echo"]
    for kind, ending in (("organizations", "works"), ("contacts", "workman"), ("deals", "workshop")):
        assert results[kind]["total"] == 7
        assert names(results, kind) == [f"{word} {ending}" for word in first_five]


def test_only_names_are_searched(client, records):
    organization = records.organization("Acme", industry="needle", website="needle.example", notes="needle")
    contact = records.contact(
        organization, name="Jo Bloggs", email="needle@acme.example", phone="needle", job_title="needle"
    )
    records.deal(contact, name="Rebuild")
    records.activity(contact, description="needle")

    nothing = {"total": 0, "matches": []}
    assert search(client, "needle") == {"organizations": nothing, "contacts": nothing, "deals": nothing}


def test_the_longest_text_is_accepted(client):
    assert search(client, "x" * 200)["organizations"]["total"] == 0


@pytest.mark.parametrize(
    "typed", [None, "", "   ", "x" * 201, "a\x00b"], ids=["none", "empty", "spaces", "long", "NUL"]
)
def test_no_text_too_much_text_and_a_nul_are_refused(client, typed):
    assert client.get("/api/search", params={} if typed is None else {"q": typed}).status_code == 422
