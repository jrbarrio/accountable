"""The Copilot's tools: what each reads, and what each refuses (R53, R55)."""

from datetime import UTC, datetime

import pytest
from app.copilot import tools
from app.copilot.api import ApiRefused, AppApi
from copilot_kit import calls, chat, kinds, says, tool_messages, use_tool


@pytest.fixture
def sample(records):
    organization = records.organization("Northwind Logistics", industry="Freight")
    jane = records.contact(organization, name="Jane Okafor")
    website = records.deal(jane, name="Website rebuild", stage="proposal", close_date="2026-12-20")
    route = records.deal(jane, name="Route study", stage="qualified", close_date="2027-02-10")
    late = records.deal(jane, name="Old quote", stage="new", close_date="2026-11-01")
    return {"organization": organization, "jane": jane, "website": website, "route": route, "late": late}


def names(result: dict) -> list[str]:
    return sorted(row["name"] for row in result["record_data"]["rows"])


@pytest.mark.parametrize(
    ("tool", "arguments", "found"),
    [
        ("search", {"q": "north"}, lambda found: found["organizations"]["total"] == 1),
        ("list_organizations", {}, lambda found: found["rows"][0]["name"] == "Northwind Logistics"),
        ("get_organization", {"id": "organization"}, lambda found: len(found["deals"]) == 3),
        ("list_contacts", {}, lambda found: found["rows"][0]["name"] == "Jane Okafor"),
        ("get_contact", {"id": "jane"}, lambda found: found["name"] == "Jane Okafor"),
        ("get_deal", {"id": "website"}, lambda found: found["name"] == "Website rebuild"),
        ("get_dashboard", {}, lambda found: found["today"] == "2026-12-08"),
    ],
)
def test_each_lookup_reads_what_its_route_gives(client, model, sample, tool, arguments, found):
    arguments = {key: sample[value]["id"] if key == "id" else value for key, value in arguments.items()}

    events, result = use_tool(client, model, tool, **arguments)

    assert found(result["record_data"])
    assert kinds(events) == ["tool", "tool_result", "text", "done"]
    assert events[1] == {"type": "tool_result", "name": tool, "ok": True}


def test_deals_can_be_narrowed_by_stage(client, model, sample):
    _, result = use_tool(client, model, "list_deals", stage="proposal")

    assert names(result) == ["Website rebuild"]


def test_deals_can_be_narrowed_to_a_month(client, model, sample):
    _, result = use_tool(client, model, "list_deals", closing_from="2026-12-01", closing_to="2026-12-31")

    assert names(result) == ["Website rebuild"]


def test_deals_can_be_narrowed_to_the_late_ones_or_an_organization(client, model, sample, records):
    other = records.contact(records.organization("Contoso"), name="Sam Lee")
    records.deal(other, name="Other deal", close_date="2026-10-01")

    _, late = use_tool(client, model, "list_deals", late_only=True)
    _, northwind = use_tool(client, model, "list_deals", organization_id=sample["organization"]["id"])

    assert names(late) == ["Old quote", "Other deal"]
    assert names(northwind) == ["Old quote", "Route study", "Website rebuild"]


def test_contacts_can_be_narrowed(client, model, sample, records):
    other = records.contact(records.organization("Contoso"), name="Sam Lee", status="customer")

    _, customers = use_tool(client, model, "list_contacts", status="customer")
    _, northwind = use_tool(client, model, "list_contacts", organization_id=sample["organization"]["id"])

    assert names(customers) == ["Sam Lee"]
    assert names(northwind) == ["Jane Okafor"]
    assert other["name"] == "Sam Lee"


def test_a_list_gives_a_few_rows_and_says_how_many_were_left_out(client, model, sample, monkeypatch):
    monkeypatch.setattr(tools, "MOST_ROWS", 2)

    _, result = use_tool(client, model, "list_deals")

    assert (result["record_data"]["total"], len(result["record_data"]["rows"])) == (3, 2)
    assert result["record_data"]["not_shown"] == 1


def test_a_very_long_result_is_cut_with_a_note(client, model, sample, monkeypatch):
    monkeypatch.setattr(tools, "MOST_CHARACTERS", 200)

    _, result = use_tool(client, model, "get_dashboard")

    assert len(result["record_data"]["cut"]) == 200
    assert "cut" in result["record_data"]["note"]


def test_a_tool_reads_as_the_person_in_their_time_zone(client, model, monkeypatch):
    from app.crm import rules

    monkeypatch.setattr(rules, "now", lambda: datetime(2026, 12, 8, 23, 30, tzinfo=UTC))
    client.headers["X-Time-Zone"] = "Asia/Tokyo"

    _, result = use_tool(client, model, "get_dashboard")

    assert result["record_data"]["today"] == "2026-12-09"
    assert "Dec 9, 2026" in model.requests[0]["body"]["messages"][0]["content"]


def test_a_tool_that_the_app_refuses_fails_with_the_apps_sentence(client, model):
    events, result = use_tool(client, model, "get_deal", id=999)

    assert result == {"error": "Deal not found."}
    assert events[1] == {"type": "tool_result", "name": "get_deal", "ok": False}
    assert kinds(events)[-2:] == ["text", "done"]


@pytest.mark.parametrize(
    ("name", "arguments"),
    [
        ("get_deal", {}),
        ("get_deal", {"id": "abc"}),
        ("get_deal", {"id": 1, "colour": "red"}),
        ("list_deals", {"closing_from": "next week"}),
        ("delete_deal", {"id": 1}),
        ("propose_move_deal", {"deal_id": 1, "stage": "archived"}),
    ],
)
def test_a_badly_made_call_or_another_tool_fails_and_the_model_is_told(client, model, sample, name, arguments):
    events, result = use_tool(client, model, name, **arguments)

    assert "error" in result
    assert events[1]["ok"] is False


def test_there_is_no_tool_that_deletes_or_edits(client, model, sample):
    # The tool list the model is given is the whole of what it can do
    model.script = [says("No.")]
    chat(client, "Delete everything")

    given = {tool["function"]["name"] for tool in model.requests[0]["body"]["tools"]}
    assert given == {
        "search",
        "list_organizations",
        "get_organization",
        "list_contacts",
        "get_contact",
        "list_deals",
        "get_deal",
        "get_dashboard",
        "propose_move_deal",
        "propose_add_activity",
        "propose_set_follow_up_done",
    }


def test_a_tool_the_model_names_that_isnt_a_tool_deletes_nothing(client, model, sample):
    use_tool(client, model, "delete_deal", id=sample["website"]["id"])

    assert client.get(f"/api/deals/{sample['website']['id']}").status_code == 200


def test_a_tool_whose_call_to_the_app_breaks_fails_without_ending_the_answer(client, model, sample, monkeypatch):
    working = AppApi.call

    async def broken(self, method, path, **options):
        if path.startswith("/deals"):
            raise ApiRefused(500, "Something went wrong.")
        return await working(self, method, path, **options)

    monkeypatch.setattr(AppApi, "call", broken)

    events, result = use_tool(client, model, "get_deal", id=sample["website"]["id"])

    assert result == {"error": "Something went wrong."}
    assert events[-1] == {"type": "done"}


def test_a_route_that_raises_fails_the_tool_and_the_answer_goes_on(client, model, sample, monkeypatch):
    def broken(*_):
        raise RuntimeError("a bug in a route")

    monkeypatch.setattr("app.crm.routes.deals._one", broken)

    events, result = use_tool(client, model, "get_deal", id=sample["website"]["id"])

    assert result == {"error": "Something went wrong."}
    assert events[1] == {"type": "tool_result", "name": "get_deal", "ok": False}
    assert events[-1] == {"type": "done"}


@pytest.mark.parametrize("argument", ["contact_id", "deal_id"])
def test_a_follow_up_is_looked_up_only_on_a_real_id(client, model, argument):
    _, result = use_tool(client, model, "propose_set_follow_up_done", activity_id=1, done=True, **{argument: "7/../x"})

    assert "Check the arguments" in result["error"]


def test_two_tools_in_a_round_each_get_their_line_and_result(client, model, sample):
    model.script = [calls(("get_deal", {"id": sample["website"]["id"]}), ("list_deals", {})), says("Both.")]

    events = chat(client, "Compare")

    assert kinds(events) == ["tool", "tool_result", "tool", "tool_result", "text", "done"]
    assert len(tool_messages(model.requests[-1])) == 2
