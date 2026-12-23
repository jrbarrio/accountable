"""Proposing changes, which changes nothing, and applying a confirmed card (R55)."""

import pytest
from conftest import PERSON
from copilot_kit import calls, chat, says, use_tool


@pytest.fixture
def sample(records):
    organization = records.organization("Northwind Logistics")
    jane = records.contact(organization, name="Jane Okafor")
    website = records.deal(jane, name="Website rebuild", stage="proposal", close_date="2026-12-20")
    route = records.deal(jane, name="Route study", stage="qualified")
    follow_up = records.activity(deal=website, type="call", description="Sent the quote", follow_up_date="2026-12-20")
    return {"jane": jane, "website": website, "route": route, "follow_up": follow_up}


def proposed(client, model, *tools: tuple[str, dict]) -> list[dict]:
    """What the card holds after the model has proposed these."""
    model.script = [calls(*tools), says("Waiting for you.")]
    [proposal] = [event for event in chat(client, "Please") if event["type"] == "proposal"]
    return proposal["changes"]


def apply(client, *changes: dict):
    return client.post("/api/copilot/apply", json={"changes": list(changes)})


def stage_of(client, deal) -> str:
    return client.get(f"/api/deals/{deal['id']}").json()["stage"]


# Proposing


def test_each_kind_of_change_is_described_in_words_from_the_records(client, model, sample):
    lines = proposed(
        client,
        model,
        ("propose_move_deal", {"deal_id": sample["route"]["id"], "stage": "negotiation"}),
        (
            "propose_add_activity",
            {"type": "note", "description": "Sent the revised quote.", "contact_id": sample["jane"]["id"]},
        ),
        (
            "propose_add_activity",
            {
                "type": "email",
                "description": "Asked for a call",
                "deal_id": sample["website"]["id"],
                "follow_up_date": "2026-12-20",
            },
        ),
        (
            "propose_set_follow_up_done",
            {"activity_id": sample["follow_up"]["id"], "done": True, "deal_id": sample["website"]["id"]},
        ),
    )

    assert [line["words"] for line in lines] == [
        "Move Route study from Qualified to Negotiation",
        "Add a note to Jane Okafor: “Sent the revised quote.”",
        "Add an email to the deal Website rebuild: “Asked for a call”, with a follow-up on Dec 20, 2026",
        "Mark the follow-up on the deal Website rebuild (due Dec 20, 2026) as done",
    ]
    assert lines[0]["change"] == {"kind": "move_deal", "deal_id": sample["route"]["id"], "stage": "negotiation"}


def test_proposing_changes_nothing(client, model, sample):
    proposed(
        client,
        model,
        ("propose_move_deal", {"deal_id": sample["route"]["id"], "stage": "won"}),
        ("propose_add_activity", {"type": "note", "description": "Hi", "contact_id": sample["jane"]["id"]}),
        (
            "propose_set_follow_up_done",
            {"activity_id": sample["follow_up"]["id"], "done": True, "deal_id": sample["website"]["id"]},
        ),
    )

    assert stage_of(client, sample["route"]) == "qualified"
    timeline = client.get(f"/api/contacts/{sample['jane']['id']}").json()["activities"]
    assert "Hi" not in [entry["description"] for entry in timeline]
    assert client.get(f"/api/deals/{sample['website']['id']}").json()["activities"][0]["done"] is False


def test_a_note_in_the_words_is_text_as_it_was_written(client, model, sample):
    note = "<b>Bold</b> [link](https://x.example) “quoted”"

    [line] = proposed(
        client,
        model,
        ("propose_add_activity", {"type": "note", "description": note, "contact_id": sample["jane"]["id"]}),
    )

    assert line["words"].endswith(f"Jane Okafor: “{note}”")


@pytest.mark.parametrize(
    ("tool", "arguments", "refusal"),
    [
        ("propose_move_deal", {"deal_id": 999, "stage": "won"}, "Deal not found."),
        ("propose_move_deal", {"deal_id": "website", "stage": "proposal"}, "is already in Proposal"),
        ("propose_move_deal", {"deal_id": "website", "stage": "archived"}, "Check the arguments"),
        ("propose_add_activity", {"type": "note", "description": "Hi", "contact_id": 999}, "Contact not found."),
        ("propose_add_activity", {"type": "note", "description": "Hi", "deal_id": 999}, "Deal not found."),
        ("propose_add_activity", {"type": "note", "description": "Hi"}, "Check the arguments"),
        (
            "propose_add_activity",
            {"type": "note", "description": "Hi", "contact_id": 1, "deal_id": 1},
            "Check the arguments",
        ),
        ("propose_add_activity", {"type": "text", "description": "Hi", "contact_id": 1}, "Check the arguments"),
        ("propose_add_activity", {"type": "note", "description": "x" * 5001, "contact_id": 1}, "Check the arguments"),
        ("propose_add_activity", {"type": "note", "description": "", "contact_id": 1}, "Check the arguments"),
        (
            "propose_add_activity",
            {"type": "call", "description": "Hi", "contact_id": 1, "follow_up_date": "2026-12-07"},
            "can't be on a day that has passed",
        ),
        ("propose_set_follow_up_done", {"activity_id": 1, "done": True}, "not both"),
        ("propose_set_follow_up_done", {"activity_id": 999, "done": True, "deal_id": 1}, "no follow-up with that id"),
    ],
)
def test_a_proposal_that_cant_be_made_is_refused_to_the_model_and_the_card_stays_empty(
    client, model, sample, tool, arguments, refusal
):
    arguments = {k: sample["website"]["id"] if v == "website" else v for k, v in arguments.items()}
    # Ids 1 are real: the first records the sample made
    events, result = use_tool(client, model, tool, **arguments)

    assert refusal in result["error"]
    assert not [event for event in events if event["type"] == "proposal"]


def test_an_activity_without_a_follow_up_cant_have_one_marked_done(client, model, sample):
    plain = client.get(f"/api/deals/{sample['route']['id']}").json()
    note = client.post(
        "/api/activities",
        json={"type": "note", "description": "No date", "happened_at": "2026-12-07T10:00:00Z", "deal_id": plain["id"]},
    ).json()

    _, result = use_tool(
        client, model, "propose_set_follow_up_done", activity_id=note["id"], done=True, deal_id=plain["id"]
    )

    assert "no follow-up with that id" in result["error"]


def test_a_follow_up_today_is_allowed(client, model, sample):
    _, result = use_tool(
        client,
        model,
        "propose_add_activity",
        type="call",
        description="Ring",
        contact_id=sample["jane"]["id"],
        follow_up_date="2026-12-08",
    )

    assert "error" not in result


# Applying


def test_a_move_goes_to_the_top_of_its_column_with_a_stage_entry_by_the_person(client, model, sample, records):
    other = records.deal(sample["jane"], name="Another", stage="negotiation")
    [line] = proposed(client, model, ("propose_move_deal", {"deal_id": sample["route"]["id"], "stage": "negotiation"}))

    response = apply(client, line["change"])

    assert response.json() == {"results": [{"status": "applied", "detail": None}]}
    negotiation = [d["name"] for d in client.get("/api/deals").json() if d["stage"] == "negotiation"]
    assert negotiation == ["Route study", other["name"]]
    deal = client.get(f"/api/deals/{sample['route']['id']}").json()
    assert deal["changed_by"] == PERSON
    assert deal["activities"][0]["description"] == "Moved from Qualified to Negotiation"
    assert deal["activities"][0]["added_by"] == PERSON


def test_winning_a_deal_makes_the_contact_a_customer_as_it_does_anywhere(client, model, sample):
    [line] = proposed(client, model, ("propose_move_deal", {"deal_id": sample["route"]["id"], "stage": "won"}))

    apply(client, line["change"])

    assert client.get(f"/api/contacts/{sample['jane']['id']}").json()["status"] == "customer"


def test_an_activity_is_added_with_its_follow_up_and_the_person(client, model, sample):
    [line] = proposed(
        client,
        model,
        (
            "propose_add_activity",
            {
                "type": "call",
                "description": "Rang Jane",
                "contact_id": sample["jane"]["id"],
                "follow_up_date": "2026-12-15",
            },
        ),
    )

    apply(client, line["change"])

    timeline = client.get(f"/api/contacts/{sample['jane']['id']}").json()["activities"]
    [added] = [entry for entry in timeline if entry["description"] == "Rang Jane"]
    assert (added["type"], added["description"], added["follow_up_date"]) == ("call", "Rang Jane", "2026-12-15")
    assert added["added_by"] == PERSON
    assert added["happened_at"].startswith("2026-12-08T12:00")


def test_a_follow_up_is_marked_done_and_not_done(client, model, sample):
    [done] = proposed(
        client,
        model,
        (
            "propose_set_follow_up_done",
            {"activity_id": sample["follow_up"]["id"], "done": True, "deal_id": sample["website"]["id"]},
        ),
    )

    apply(client, done["change"])
    marked = client.get(f"/api/deals/{sample['website']['id']}").json()["activities"][0]
    assert (marked["done"], marked["changed_by"]) == (True, PERSON)

    apply(client, {**done["change"], "done": False})
    assert client.get(f"/api/deals/{sample['website']['id']}").json()["activities"][0]["done"] is False


def test_changes_are_applied_in_order(client, model, sample):
    first = {"kind": "move_deal", "deal_id": sample["route"]["id"], "stage": "proposal"}
    second = {"kind": "move_deal", "deal_id": sample["route"]["id"], "stage": "negotiation"}

    response = apply(client, first, second)

    assert [r["status"] for r in response.json()["results"]] == ["applied", "applied"]
    assert stage_of(client, sample["route"]) == "negotiation"


def test_the_first_refusal_stops_the_rest_and_says_which_were_made(client, model, sample):
    good = {"kind": "move_deal", "deal_id": sample["route"]["id"], "stage": "proposal"}
    gone = {"kind": "move_deal", "deal_id": 999, "stage": "won"}
    never = {"kind": "move_deal", "deal_id": sample["website"]["id"], "stage": "lost"}

    response = apply(client, good, gone, never)

    assert response.json()["results"] == [
        {"status": "applied", "detail": None},
        {"status": "refused", "detail": "Deal not found."},
        {"status": "not_tried", "detail": None},
    ]
    assert stage_of(client, sample["route"]) == "proposal"
    assert stage_of(client, sample["website"]) == "proposal"


def test_the_apps_own_rules_still_refuse_with_their_own_sentence(client, records, sample):
    route = sample["route"]
    assert records.move(route, "won").status_code == 200
    jane = client.get(f"/api/contacts/{sample['jane']['id']}").json()
    elsewhere = records.organization("Contoso")
    moved = {
        **{k: jane[k] for k in ("name", "status", "email", "phone", "job_title")},
        "organization_id": elsewhere["id"],
    }
    # Her other open deal has to go first, since an open deal needs a contact at its organization
    assert records.move(sample["website"], "lost").status_code == 200
    assert client.put(f"/api/contacts/{jane['id']}", json=moved).status_code == 200

    response = apply(client, {"kind": "move_deal", "deal_id": route["id"], "stage": "negotiation"})

    [result] = response.json()["results"]
    assert result["status"] == "refused"
    assert "no longer works at Northwind Logistics" in result["detail"]


@pytest.mark.parametrize(
    "changes",
    [
        [],
        [{"kind": "delete_deal", "deal_id": 1}],
        [{"kind": "edit_deal", "deal_id": 1, "name": "x"}],
        [{"deal_id": 1, "stage": "won"}],
        [{"kind": "move_deal", "deal_id": 1, "stage": "archived"}],
        [{"kind": "move_deal", "deal_id": "one", "stage": "won"}],
        [{"kind": "add_activity", "type": "note", "description": "Hi"}],
        [{"kind": "add_activity", "type": "stage", "description": "Hi", "contact_id": 1}],
        [{"kind": "move_deal", "deal_id": 1, "stage": "won"}] * 21,
    ],
)
def test_only_the_three_kinds_of_change_are_accepted(client, sample, changes):
    response = client.post("/api/copilot/apply", json={"changes": changes})

    assert response.status_code == 422
    assert stage_of(client, sample["route"]) == "qualified"
