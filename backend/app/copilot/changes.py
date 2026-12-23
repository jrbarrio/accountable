"""The changes the Copilot can propose, the words that describe each, and applying a confirmed card."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

from app.copilot.api import ApiRefused, AppApi
from app.crm import schemas

MOST_ON_A_CARD = 20
STAGE_NAMES = {stage: stage.capitalize() for stage in schemas.Stage.__args__}


def now() -> datetime:
    return datetime.now(UTC)


def day(value: date | str) -> str:
    """Dec 8, 2026"""
    when = date.fromisoformat(value) if isinstance(value, str) else value
    return f"{when:%b} {when.day}, {when.year}"


class MoveDeal(BaseModel):
    kind: Literal["move_deal"]
    deal_id: schemas.Id
    stage: schemas.Stage

    async def apply(self, api: AppApi) -> None:
        # The top of the column, as with a deal moved in its form
        await api.call("POST", f"/deals/{self.deal_id}/move", json={"stage": self.stage, "position": 0})


class AddActivity(BaseModel):
    kind: Literal["add_activity"]
    type: schemas.LoggedType
    description: Annotated[str, Field(min_length=1, max_length=5000)]
    contact_id: schemas.Id | None = None
    deal_id: schemas.Id | None = None
    follow_up_date: schemas.Day | None = None

    @model_validator(mode="after")
    def one_parent(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Give a contact or a deal, not both.")
        return self

    async def apply(self, api: AppApi) -> None:
        body = self.model_dump(mode="json", exclude={"kind"}) | {"happened_at": now().isoformat()}
        await api.call("POST", "/activities", json=body)


class SetFollowUpDone(BaseModel):
    kind: Literal["set_follow_up_done"]
    activity_id: schemas.Id
    done: bool

    async def apply(self, api: AppApi) -> None:
        await api.call("PUT", f"/activities/{self.activity_id}/done", json={"done": self.done})


Change = Annotated[MoveDeal | AddActivity | SetFollowUpDone, Field(discriminator="kind")]


class Card:
    """What the Copilot has proposed in one question, each change with its words."""

    def __init__(self):
        self.lines: list[dict] = []

    def add(self, change: MoveDeal | AddActivity | SetFollowUpDone, words: str) -> None:
        if len(self.lines) >= MOST_ON_A_CARD:
            raise ValueError(f"A card holds at most {MOST_ON_A_CARD} changes. Propose the rest in another question.")
        self.lines.append({"words": words, "change": change.model_dump(mode="json")})


async def apply(api: AppApi, changes: list[MoveDeal | AddActivity | SetFollowUpDone]) -> list[dict]:
    """Each change in order, stopping at the first the app refuses."""
    results: list[dict] = []
    for change in changes:
        try:
            await change.apply(api)
        except ApiRefused as refusal:
            results.append({"status": "refused", "detail": refusal.sentence})
            break
        results.append({"status": "applied", "detail": None})
    results += [{"status": "not_tried", "detail": None}] * (len(changes) - len(results))
    return results
