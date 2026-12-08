import pytest


@pytest.fixture
def jane(records):
    return records.contact(records.organization())


def valid_body(contact):
    return {
        "name": "Website rebuild",
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
        "stage": "new",
        "value": 10_000,
        "probability": 10,
        "close_date": "2027-01-15",
    }


@pytest.mark.parametrize("missing", list(valid_body({"organization_id": 1, "id": 1})))
def test_every_deal_field_is_required(client, jane, missing):
    """R13"""
    body = valid_body(jane)
    del body[missing]
    assert client.post("/api/deals", json=body).status_code == 422


@pytest.mark.parametrize(
    "change",
    [
        {"value": 10.5},
        {"value": -1},
        {"probability": 101},
        {"probability": -1},
        {"stage": "maybe"},
        {"name": ""},
    ],
)
def test_deal_values_are_checked(client, jane, change):
    """R13"""
    assert client.post("/api/deals", json=valid_body(jane) | change).status_code == 422


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_a_closed_deal_cannot_have_a_future_date(client, records, jane, stage):
    """R21"""
    future = valid_body(jane) | {"stage": stage, "close_date": "2026-12-09"}
    assert client.post("/api/deals", json=future).status_code == 422

    deal = records.deal(jane, stage=stage)
    assert records.edit_deal(deal, close_date="2026-12-09").status_code == 422
    assert records.edit_deal(deal, close_date="2026-12-08").status_code == 200


def test_closing_by_drag_sets_today_and_reopening_restores_the_date(records, jane):
    """R21"""
    deal = records.deal(jane, close_date="2027-02-01")

    won = records.move(deal, "won").json()
    assert (won["close_date"], won["previous_close_date"]) == ("2026-12-08", "2027-02-01")
    assert won["probability"] == 100

    lost = records.move(deal, "lost").json()
    assert (lost["previous_close_date"], lost["probability"]) == ("2027-02-01", 0)

    reopened = records.move(deal, "proposal").json()
    assert (reopened["close_date"], reopened["previous_close_date"]) == ("2027-02-01", None)
    assert reopened["probability"] == 50


def test_closing_in_the_form_remembers_the_expected_date(records, jane):
    """R21"""
    deal = records.deal(jane, close_date="2027-02-01")
    won = records.edit_deal(deal, stage="won", close_date="2026-12-03").json()
    assert (won["close_date"], won["previous_close_date"]) == ("2026-12-03", "2027-02-01")
    assert records.edit_deal(deal, stage="new").json()["close_date"] == "2027-02-01"


def test_the_contact_must_work_at_the_organization_when_adding(client, records, jane):
    """R14"""
    contoso = records.organization("Contoso")
    body = valid_body(jane) | {"organization_id": contoso["id"]}
    response = client.post("/api/deals", json=body)
    assert response.status_code == 422
    assert response.json()["detail"] == "Jane Okafor doesn't work at Contoso."
    # Closed deals are no exception.
    assert client.post("/api/deals", json=body | {"stage": "won", "close_date": "2026-12-01"}).status_code == 422


@pytest.mark.parametrize("stage", ["new", "won"])
def test_the_contact_must_match_when_either_is_changed(records, jane, stage):
    """R14"""
    sam = records.contact(records.organization("Contoso"), "Sam")
    deal = records.deal(jane, stage=stage)
    assert records.edit_deal(deal, contact_id=sam["id"]).status_code == 422
    assert records.edit_deal(deal, organization_id=sam["organization_id"]).status_code == 422
    both = records.edit_deal(deal, organization_id=sam["organization_id"], contact_id=sam["id"])
    assert both.status_code == 200


def test_after_a_contact_moves_a_won_deal_can_be_edited_but_not_reopened(client, records, jane):
    """R14"""
    deal = records.deal(jane, stage="won")
    contoso = records.organization("Contoso")
    body = {"organization_id": contoso["id"], "name": jane["name"], "status": "customer"}
    assert client.put(f"/api/contacts/{jane['id']}", json=body).status_code == 200

    renamed = records.edit_deal(deal, name="Website rebuild, phase 1")
    assert renamed.status_code == 200
    assert renamed.json()["contact_organization_name"] == "Contoso"

    sentence = (
        "Jane Okafor no longer works at Northwind Logistics. "
        "Edit the deal and choose another contact to reopen it."
    )
    for response in (records.move(deal, "negotiation"), records.edit_deal(deal, stage="new")):
        assert response.status_code == 409
        assert response.json()["detail"] == sentence
    assert records.get("deals", deal)["stage"] == "won"
    # Moving between Won and Lost is not reopening.
    assert records.move(deal, "lost").status_code == 200

    sam = records.contact({"id": deal["organization_id"]}, "Sam")
    assert records.edit_deal(deal, stage="new", contact_id=sam["id"]).status_code == 200


def status(records, contact):
    return records.get("contacts", contact)["status"]


@pytest.mark.parametrize("win", ["drag", "edit", "create"])
def test_winning_makes_the_contact_a_customer(records, jane, win):
    """R22"""
    if win == "create":
        deal = records.deal(jane, stage="won")
    else:
        deal = records.deal(jane)
        assert status(records, jane) == "lead"
        records.move(deal, "won") if win == "drag" else records.edit_deal(deal, stage="won")
    assert status(records, jane) == "customer"

    records.move(deal, "proposal")
    assert status(records, jane) == "customer"


def entries(records, deal):
    return [a["description"] for a in records.get("deals", deal)["activities"]]


def test_each_change_of_stage_adds_one_entry(records, jane):
    """R23"""
    deal = records.deal(jane, stage="proposal")
    records.deal(jane, "Another", stage="proposal")
    assert entries(records, deal) == []

    records.move(deal, "proposal", 1)  # reordering
    records.edit_deal(deal, name="Renamed")
    assert entries(records, deal) == []

    records.move(deal, "negotiation")
    assert entries(records, deal) == ["Moved from Proposal to Negotiation"]
    records.edit_deal(deal, stage="won")
    assert entries(records, deal)[0] == "Moved from Negotiation to Won"
    assert len(entries(records, deal)) == 2


def test_a_deal_takes_the_usual_probability_when_it_moves(records, jane):
    """R20"""
    deal = records.deal(jane, probability=33)
    assert records.move(deal, "qualified").json()["probability"] == 25
    assert records.edit_deal(deal, stage="proposal").json()["probability"] == 50
    assert records.edit_deal(deal, stage="negotiation", probability=90).json()["probability"] == 90


def test_a_probability_set_by_hand_stays_until_the_stage_changes(records, jane):
    """R20"""
    deal = records.deal(jane, probability=33)
    records.deal(jane, "Another")
    assert records.move(deal, "new", 1).json()["probability"] == 33
    assert records.edit_deal(deal, value=12_000).json()["probability"] == 33
    assert records.edit_deal(deal, probability=45).json()["probability"] == 45


def column(client, stage):
    return [d["name"] for d in client.get("/api/deals").json() if d["stage"] == stage]


def test_new_deals_go_to_the_top_of_their_column(client, records, jane):
    """R27"""
    for name in ("A", "B", "C"):
        records.deal(jane, name, stage="qualified")
    assert column(client, "qualified") == ["C", "B", "A"]


def test_a_move_saves_the_exact_place(client, records, jane):
    """R26"""
    c, b, a = [records.deal(jane, name) for name in ("C", "B", "A")]
    assert column(client, "new") == ["A", "B", "C"]

    records.move(a, "new", 2)
    assert column(client, "new") == ["B", "C", "A"]
    records.move(a, "new", 1)
    assert column(client, "new") == ["B", "A", "C"]

    z, y = records.deal(jane, "Z", stage="won"), records.deal(jane, "Y", stage="won")
    records.move(a, "won", 1)
    assert column(client, "won") == ["Y", "A", "Z"]
    assert column(client, "new") == ["B", "C"]

    records.move(b, "won", 99)  # past the end
    assert column(client, "won") == ["Y", "A", "Z", "B"]


def test_a_deal_moved_in_the_form_goes_to_the_top(client, records, jane):
    """R26"""
    records.deal(jane, "Already there", stage="proposal")
    deal = records.deal(jane, "Mover")
    records.edit_deal(deal, stage="proposal")
    assert column(client, "proposal") == ["Mover", "Already there"]


def places(client, stage):
    return [(d["name"], d["position"]) for d in client.get("/api/deals").json() if d["stage"] == stage]


def test_the_column_a_deal_leaves_is_renumbered(client, records, jane):
    """R26"""
    _, b, c = [records.deal(jane, name) for name in ("A", "B", "C")]
    records.move(b, "qualified")
    assert places(client, "new") == [("C", 0), ("A", 1)]
    records.edit_deal(c, stage="proposal")
    assert places(client, "new") == [("A", 0)]


def test_late_and_expected_revenue_come_with_each_deal(client, records, jane):
    """R24"""
    records.deal(jane, "Late", close_date="2026-12-07")
    records.deal(jane, "Due today", close_date="2026-12-08", probability=33, value=1_000)
    found = {d["name"]: d for d in client.get("/api/deals").json()}
    assert found["Late"]["is_late"] and not found["Due today"]["is_late"]
    assert found["Due today"]["expected_revenue"] == 330
