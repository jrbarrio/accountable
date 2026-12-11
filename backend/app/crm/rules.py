"""The sales rules: stages, what a change of stage does, and the figures worked from deals."""

from contextvars import ContextVar
from datetime import UTC, date, datetime, tzinfo
from typing import TypedDict
from zoneinfo import ZoneInfo

OPEN_STAGES = ("new", "qualified", "proposal", "negotiation")
CLOSED_STAGES = ("won", "lost")
STAGES = OPEN_STAGES + CLOSED_STAGES
FUNNEL_STAGES = OPEN_STAGES + ("won",)
STATUSES = ("lead", "qualified", "customer")
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}


# Of the person whose request is being answered
_time_zone: ContextVar[tzinfo] = ContextVar("time_zone", default=UTC)


def use_time_zone(name: str | None) -> None:
    """From here on, take today as it is in this time zone, or in UTC if there is no such one."""
    try:
        zone = ZoneInfo(name) if name else UTC
    except (KeyError, ValueError, OSError):  # unknown, or not a time zone's name at all
        zone = UTC
    _time_zone.set(zone)


def today() -> date:
    """The date where the person asking is. Everything that needs "today" asks here."""
    return now().astimezone(_time_zone.get()).date()


def now() -> datetime:
    return datetime.now(UTC)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date, on: date) -> bool:
    return is_open(stage) and close_date < on


def expected_revenue(value: int, probability: int) -> int:
    """Value times probability, rounded half up to whole dollars."""
    return (value * probability + 50) // 100


def first_open_stage(stage: str) -> str:
    """The funnel history a new deal starts with."""
    return stage if is_open(stage) else "new"


def stage_change(
    deal,
    stage: str,
    on: date,
    probability: int | None = None,
    close_date: date | None = None,
) -> dict:
    """The fields a deal takes when it moves to another stage.

    `probability` and `close_date` are values sent with the change, which win over the usual ones.
    """
    changes = {
        "stage": stage,
        "probability": USUAL_PROBABILITY[stage] if probability is None else probability,
    }
    if is_open(stage):
        changes["last_open_stage"] = stage
        if not is_open(deal["stage"]):
            changes["close_date"] = close_date or deal["previous_close_date"] or deal["close_date"]
            changes["previous_close_date"] = None
        elif close_date:
            changes["close_date"] = close_date
    else:
        if is_open(deal["stage"]):
            changes["previous_close_date"] = deal["close_date"]
        changes["close_date"] = close_date or on
    return changes


def stage_entry(old: str, new: str) -> str:
    return f"Moved from {old.capitalize()} to {new.capitalize()}"


class StageTotal(TypedDict):
    stage: str
    count: int
    value: int
    expected: int


def stage_totals(deals) -> list[StageTotal]:
    """Count, value and expected revenue of the deals in each open stage."""
    totals = {s: StageTotal(stage=s, count=0, value=0, expected=0) for s in OPEN_STAGES}
    for deal in deals:
        if is_open(deal["stage"]):
            total = totals[deal["stage"]]
            total["count"] += 1
            total["value"] += deal["value"]
            total["expected"] += expected_revenue(deal["value"], deal["probability"])
    return list(totals.values())


def funnel_reach(stage: str, last_open_stage: str) -> str:
    """The furthest funnel stage a deal got to. A lost deal stops where it was lost from."""
    return last_open_stage if stage == "lost" else stage


def funnel(deals) -> list[dict]:
    reaches = [(FUNNEL_STAGES.index(funnel_reach(d["stage"], d["last_open_stage"])), d["value"]) for d in deals]
    return [
        {"stage": stage, "value": sum(value for reach, value in reaches if reach >= index)}
        for index, stage in enumerate(FUNNEL_STAGES)
    ]


def months_ending(on: date, count: int = 12) -> list[date]:
    """The first day of each of the last `count` months, ending with `on`'s own month."""
    latest = on.year * 12 + on.month - 1
    return [date(m // 12, m % 12 + 1, 1) for m in range(latest - count + 1, latest + 1)]


class MonthTotal(TypedDict):
    month: date
    value: int
    count: int


def won_by_month(deals, on: date) -> list[MonthTotal]:
    months = {m: MonthTotal(month=m, value=0, count=0) for m in months_ending(on)}
    for deal in deals:
        if deal["stage"] == "won":
            month = months.get(deal["close_date"].replace(day=1))
            if month:
                month["value"] += deal["value"]
                month["count"] += 1
    return list(months.values())


def follow_up_status(due: date, on: date) -> str:
    if due < on:
        return "overdue"
    return "today" if due == on else "upcoming"


def delete_refusal(name: str, linked: dict[str, int], subject: str = "It has") -> str | None:
    """Why a record can't be deleted yet, or None if it can.

    `linked` counts what points at the record, keyed "contacts", "deals" or "activities".
    """
    singular = {"contacts": "contact", "deals": "deal", "activities": "activity"}
    counts = {noun: count for noun, count in linked.items() if count}
    if not counts:
        return None
    listed = " and ".join(f"{n} {singular[noun] if n == 1 else noun}" for noun, n in counts.items())
    pronoun = "it" if sum(counts.values()) == 1 else "them"
    if subject == "They have":
        pronoun = "that" if pronoun == "it" else "those"
    # Activities can be deleted but not moved to another record.
    advice = "Delete" if set(counts) == {"activities"} else "Move or delete"
    return f"{name} can't be deleted yet. {subject} {listed}. {advice} {pronoun} first."
