"""The tools the model can call. Lookups read the app's API. A propose tool changes nothing: it adds to the card."""

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import date

from pydantic import TypeAdapter, ValidationError

from app.copilot import prompt
from app.copilot.api import ApiRefused, AppApi
from app.copilot.changes import STAGE_NAMES, AddActivity, Card, MoveDeal, SetFollowUpDone, day
from app.crm import schemas

MOST_ROWS = 100
MOST_CHARACTERS = 30_000
WAITING = "Proposed. It changes nothing until the person confirms the card."

_id = TypeAdapter(schemas.Id).validate_python


class ToolRefused(Exception):
    """The tool can't do that, with a sentence for the model to read."""


@dataclass(frozen=True)
class Tool:
    name: str
    description: str
    properties: dict
    required: tuple[str, ...]
    run: Callable[..., Awaitable[object]]

    def for_model(self) -> dict:
        parameters = {"type": "object", "properties": self.properties, "required": list(self.required)}
        return {
            "type": "function",
            "function": {"name": self.name, "description": self.description, "parameters": parameters},
        }


TOOLS: dict[str, Tool] = {}


def tool(about: str, required: tuple[str, ...] = (), **properties: dict):
    def register(function):
        TOOLS[function.__name__] = Tool(function.__name__, about, properties, required, function)
        return function

    return register


def for_model() -> list[dict]:
    return [each.for_model() for each in TOOLS.values()]


def _capped(rows: list) -> dict:
    return {"total": len(rows), "rows": rows[:MOST_ROWS], "not_shown": max(0, len(rows) - MOST_ROWS)}


def _on_or_after(rows: list[dict], field: str, earliest: str | None) -> list[dict]:
    return [row for row in rows if row[field] >= earliest] if earliest else rows


def _on_or_before(rows: list[dict], field: str, latest: str | None) -> list[dict]:
    return [row for row in rows if row[field] <= latest] if latest else rows


def _iso_day(value: str | None, name: str) -> str | None:
    if value is None:
        return None
    try:
        return date.fromisoformat(value).isoformat()
    except (TypeError, ValueError):
        raise ToolRefused(f"{name} must be a date written like 2026-12-08.") from None


ID = {"type": "integer"}


@tool("Finds organizations, contacts and deals by part of a name.", ("q",), q={"type": "string"})
async def search(api: AppApi, card: Card, q: str):
    return await api.get("/search", q=q)


@tool("Lists organizations with their number of contacts and open deals and their open value.")
async def list_organizations(api: AppApi, card: Card):
    return _capped(await api.get("/organizations"))


@tool("One organization with its contacts and deals.", ("id",), id=ID)
async def get_organization(api: AppApi, card: Card, id: int):
    return await api.get(f"/organizations/{_id(id)}")


@tool(
    "Lists contacts. Optionally only one organization's, or one status: lead, qualified or customer.",
    organization_id=ID,
    status={"type": "string"},
)
async def list_contacts(api: AppApi, card: Card, organization_id: int | None = None, status: str | None = None):
    rows = await api.get("/contacts")
    rows = [row for row in rows if organization_id is None or row["organization_id"] == organization_id]
    return _capped([row for row in rows if status is None or row["status"] == status])


@tool("One contact with their deals and their timeline of activities.", ("id",), id=ID)
async def get_contact(api: AppApi, card: Card, id: int):
    return await api.get(f"/contacts/{_id(id)}")


@tool(
    "Lists deals in board order, with stage, value, probability, close date, expected revenue and is_late. "
    "Dates are written like 2026-12-08. Every filter is optional.",
    stage={"type": "string", "enum": list(STAGE_NAMES)},
    organization_id=ID,
    closing_from={"type": "string"},
    closing_to={"type": "string"},
    late_only={"type": "boolean"},
)
async def list_deals(
    api: AppApi,
    card: Card,
    stage: str | None = None,
    organization_id: int | None = None,
    closing_from: str | None = None,
    closing_to: str | None = None,
    late_only: bool = False,
):
    first, last = _iso_day(closing_from, "closing_from"), _iso_day(closing_to, "closing_to")
    rows = await api.get("/deals")
    rows = [row for row in rows if stage is None or row["stage"] == stage]
    rows = [row for row in rows if organization_id is None or row["organization_id"] == organization_id]
    rows = [row for row in rows if row["is_late"] or not late_only]
    return _capped(_on_or_before(_on_or_after(rows, "close_date", first), "close_date", last))


@tool("One deal with its timeline of activities.", ("id",), id=ID)
async def get_deal(api: AppApi, card: Card, id: int):
    return await api.get(f"/deals/{_id(id)}")


@tool(
    "The dashboard: figures for open deals and won deals, the funnel, recent activity and the follow-ups still to do."
)
async def get_dashboard(api: AppApi, card: Card):
    return await api.get("/dashboard")


@tool(
    "Proposes moving a deal to another stage. Changes nothing until the person confirms.",
    ("deal_id", "stage"),
    deal_id=ID,
    stage={"type": "string", "enum": list(STAGE_NAMES)},
)
async def propose_move_deal(api: AppApi, card: Card, deal_id: int, stage: str):
    change = MoveDeal(kind="move_deal", deal_id=deal_id, stage=stage)  # ty: ignore[invalid-argument-type]
    deal = await api.get(f"/deals/{change.deal_id}")
    if deal["stage"] == stage:
        raise ToolRefused(f"{deal['name']} is already in {STAGE_NAMES[stage]}.")
    card.add(change, f"Move {deal['name']} from {STAGE_NAMES[deal['stage']]} to {STAGE_NAMES[stage]}")
    return WAITING


async def _parent_name(api: AppApi, contact_id: int | None, deal_id: int | None) -> str:
    if contact_id is not None:
        return (await api.get(f"/contacts/{contact_id}"))["name"]
    return f"the deal {(await api.get(f'/deals/{deal_id}'))['name']}"


@tool(
    "Proposes adding a note, call or email to a contact or to a deal (give one of contact_id or deal_id), "
    "with an optional follow-up date written like 2026-12-08, today or later. "
    "Changes nothing until the person confirms.",
    ("type", "description"),
    type={"type": "string", "enum": ["note", "call", "email"]},
    description={"type": "string"},
    contact_id=ID,
    deal_id=ID,
    follow_up_date={"type": "string"},
)
async def propose_add_activity(api: AppApi, card: Card, **arguments):
    change = AddActivity(kind="add_activity", **arguments)
    if change.follow_up_date and change.follow_up_date < await api.today():
        raise ToolRefused("A follow-up can't be on a day that has passed.")
    article = "an" if change.type == "email" else "a"
    words = f"Add {article} {change.type} to {await _parent_name(api, change.contact_id, change.deal_id)}: “{change.description}”"
    if change.follow_up_date:
        words += f", with a follow-up on {day(change.follow_up_date)}"
    card.add(change, words)
    return WAITING


@tool(
    "Proposes marking a follow-up done or not done. Give the activity's id and the contact_id or deal_id it is on. "
    "Changes nothing until the person confirms.",
    ("activity_id", "done"),
    activity_id=ID,
    done={"type": "boolean"},
    contact_id=ID,
    deal_id=ID,
)
async def propose_set_follow_up_done(
    api: AppApi, card: Card, activity_id: int, done: bool, contact_id: int | None = None, deal_id: int | None = None
):
    change = SetFollowUpDone(kind="set_follow_up_done", activity_id=activity_id, done=done)
    if (contact_id is None) == (deal_id is None):
        raise ToolRefused("Give the contact_id or the deal_id that the activity is on, not both.")
    record = await api.get(f"/contacts/{_id(contact_id)}" if contact_id is not None else f"/deals/{_id(deal_id)}")
    found = [each for each in record["activities"] if each["id"] == change.activity_id]
    if not found or not found[0]["follow_up_date"]:
        raise ToolRefused(f"{record['name']} has no follow-up with that id.")
    parent = record["name"] if contact_id is not None else f"the deal {record['name']}"
    due = day(found[0]["follow_up_date"])
    card.add(change, f"Mark the follow-up on {parent} (due {due}) as {'done' if done else 'not done'}")
    return WAITING


def _arguments(raw: str | None) -> dict:
    try:
        arguments = json.loads(raw) if raw else {}
    except ValueError:
        arguments = None
    if not isinstance(arguments, dict):
        raise ToolRefused("The arguments must be a JSON object.")
    return arguments


def _refusal(error: Exception) -> str:
    if isinstance(error, ValidationError):
        first = error.errors()[0]
        return f"Check the arguments: {'.'.join(map(str, first['loc'])) or 'value'}: {first['msg']}"
    return str(error)


async def run(name: str, raw_arguments: str | None, api: AppApi, card: Card) -> tuple[bool, str]:
    """Runs a tool the model asked for. Gives whether it worked, and what to tell the model."""
    try:
        if name not in TOOLS:
            raise ToolRefused(f"There is no tool called {name}.")
        result = await TOOLS[name].run(api, card, **_arguments(raw_arguments))
    except ApiRefused as refusal:
        return False, prompt.tool_failure(refusal.sentence)
    except TypeError:
        return False, prompt.tool_failure("Check the arguments: one is missing or isn't one of the tool's.")
    except (ToolRefused, ValidationError, ValueError) as error:
        return False, prompt.tool_failure(_refusal(error))
    content = prompt.tool_result(result)
    if len(content) > MOST_CHARACTERS:
        cut = {"cut": content[:MOST_CHARACTERS], "note": "This result was too long and was cut. Ask for less."}
        content = prompt.tool_result(cut)
    return True, content
