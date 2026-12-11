from datetime import UTC

from fastapi import APIRouter, HTTPException
from sqlalchemy import bindparam, delete, insert, select, update

from app.auth import PersonDep
from app.crm import queries, rules, schemas
from app.crm.tables import activities, adding, contacts, deals, organizations
from app.db import DatabaseDep

router = APIRouter(prefix="/deals")


def _one(connection, deal_id: int) -> dict:
    found = queries.find_deals(connection, deals.c.id == deal_id)
    if not found:
        raise HTTPException(404, "Deal not found.")
    return found[0]


def _refusal(connection, deal) -> str | None:
    logged = queries.count(connection, activities, activities.c.deal_id == deal["id"])
    return rules.delete_refusal(deal["name"], {"activities": logged})


def _check_contact(connection, organization_id: int, contact_id: int, reopening=False) -> None:
    """The main contact must work at the deal's organization."""
    organization = queries.get_or_404(connection, organizations, organization_id, "Organization")
    contact = queries.get_or_404(connection, contacts, contact_id, "Contact")
    if contact["organization_id"] == organization_id:
        return
    if reopening:
        raise HTTPException(
            409,
            f"{contact['name']} no longer works at {organization['name']}. "
            "Edit the deal and choose another contact to reopen it.",
        )
    raise HTTPException(422, f"{contact['name']} doesn't work at {organization['name']}.")


def _check_close_date(stage: str, close_date) -> None:
    if not rules.is_open(stage) and close_date > rules.today():
        raise HTTPException(422, "A Won or Lost deal can't have a close date in the future.")


def _column(connection, stage: str, without: int) -> list[int]:
    query = (
        select(deals.c.id).where(deals.c.stage == stage, deals.c.id != without).order_by(deals.c.position, deals.c.id)
    )
    return list(connection.scalars(query))


def _save_order(connection, deal_ids: list[int]) -> None:
    if deal_ids:
        connection.execute(
            update(deals).where(deals.c.id == bindparam("deal_id")).values(position=bindparam("place")),
            [{"deal_id": deal_id, "place": place} for place, deal_id in enumerate(deal_ids)],
        )


def _place(connection, deal_id: int, stage: str, position: int) -> None:
    order = _column(connection, stage, without=deal_id)
    order.insert(min(position, len(order)), deal_id)
    _save_order(connection, order)


def _win(connection, contact_id: int, person: str) -> None:
    """The contact becomes a customer, which changes nothing for one who already is."""
    to_win = update(contacts).where(contacts.c.id == contact_id, contacts.c.status != "customer")
    connection.execute(to_win.values(status="customer", changed_by=person))


def _stage_changed(connection, deal_id: int, old: str, new: str, contact_id: int, person: str) -> None:
    """Everything that follows from a deal reaching another stage, apart from its own fields."""
    _save_order(connection, _column(connection, old, without=deal_id))  # close the gap it left
    connection.execute(
        insert(activities).values(
            deal_id=deal_id,
            type="stage",
            description=rules.stage_entry(old, new),
            happened_at=rules.now().astimezone(UTC).replace(tzinfo=None),
            **adding(person),
        )
    )
    if new == "won":
        _win(connection, contact_id, person)


@router.get("", response_model=list[schemas.Deal])
def list_deals(database: DatabaseDep):
    with database.read() as connection:
        return queries.find_deals(connection)


@router.post("", response_model=schemas.Deal, status_code=201)
def add_deal(data: schemas.DealIn, database: DatabaseDep, person: PersonDep):
    with database.write() as connection:
        _check_contact(connection, data.organization_id, data.contact_id)
        _check_close_date(data.stage, data.close_date)
        history = {"last_open_stage": rules.first_open_stage(data.stage), "position": 0}
        result = connection.execute(insert(deals).values(data.model_dump() | history | adding(person)))
        deal_id = result.inserted_primary_key[0]
        _place(connection, deal_id, data.stage, 0)
        if data.stage == "won":
            _win(connection, data.contact_id, person)
        return _one(connection, deal_id)


@router.get("/{deal_id}", response_model=schemas.DealDetail)
def get_deal(deal_id: schemas.Id, database: DatabaseDep):
    with database.read() as connection:
        deal = _one(connection, deal_id)
        return dict(
            deal,
            activities=queries.find_activities(connection, activities.c.deal_id == deal_id),
            delete_refusal=_refusal(connection, deal),
        )


@router.put("/{deal_id}", response_model=schemas.Deal)
def edit_deal(deal_id: schemas.Id, data: schemas.DealUpdate, database: DatabaseDep, person: PersonDep):
    with database.write() as connection:
        deal = _one(connection, deal_id)
        moved = data.stage != deal["stage"]
        relinked = (data.organization_id, data.contact_id) != (
            deal["organization_id"],
            deal["contact_id"],
        )
        if relinked:
            _check_contact(connection, data.organization_id, data.contact_id)
        elif rules.is_open(data.stage):
            reopening = not rules.is_open(deal["stage"])
            _check_contact(connection, data.organization_id, data.contact_id, reopening)

        changes = data.model_dump(exclude_none=True)
        if moved:
            changes |= rules.stage_change(deal, data.stage, rules.today(), data.probability, data.close_date)
        close_date = changes.get("close_date", deal["close_date"])
        # A saved date is left as it is: someone further east may have set it, and it is still tomorrow here.
        closing = rules.is_open(deal["stage"]) and not rules.is_open(data.stage)
        if closing or close_date != deal["close_date"]:
            _check_close_date(data.stage, close_date)
        connection.execute(update(deals).where(deals.c.id == deal_id).values(changes | {"changed_by": person}))
        if moved:
            _place(connection, deal_id, data.stage, 0)
            _stage_changed(connection, deal_id, deal["stage"], data.stage, data.contact_id, person)
        return _one(connection, deal_id)


@router.post("/{deal_id}/move", response_model=schemas.Deal)
def move_deal(deal_id: schemas.Id, data: schemas.DealMove, database: DatabaseDep, person: PersonDep):
    """A card dropped on the board: another column, or another place in the same one."""
    with database.write() as connection:
        deal = _one(connection, deal_id)
        if data.stage != deal["stage"]:
            if rules.is_open(data.stage):
                _check_contact(connection, deal["organization_id"], deal["contact_id"], reopening=True)
            changes = rules.stage_change(deal, data.stage, rules.today()) | {"changed_by": person}
            connection.execute(update(deals).where(deals.c.id == deal_id).values(changes))
            _stage_changed(connection, deal_id, deal["stage"], data.stage, deal["contact_id"], person)
        _place(connection, deal_id, data.stage, data.position)
        return _one(connection, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: schemas.Id, database: DatabaseDep):
    with database.write() as connection:
        if refusal := _refusal(connection, _one(connection, deal_id)):
            raise HTTPException(409, refusal)
        connection.execute(delete(deals).where(deals.c.id == deal_id))
