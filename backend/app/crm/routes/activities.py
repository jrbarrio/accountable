from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException
from sqlalchemy import delete, insert, update

from app.crm import queries, rules, schemas
from app.crm.tables import activities, contacts, deals
from app.db import DatabaseDep

router = APIRouter(prefix="/activities")


def _stored_time(happened_at: datetime) -> datetime:
    """Check it isn't in the future, and turn it into the UTC the table holds."""
    # A minute's grace for a form filled in "now".
    if happened_at > rules.now() + timedelta(minutes=1):
        raise HTTPException(422, "An activity can't have happened in the future.")
    return happened_at.astimezone(timezone.utc).replace(tzinfo=None)


def _one(connection, activity_id: int) -> dict:
    found = queries.find_activities(connection, activities.c.id == activity_id)
    if not found:
        raise HTTPException(404, "Activity not found.")
    return found[0]


@router.post("", response_model=schemas.Activity, status_code=201)
def log_activity(data: schemas.ActivityIn, database: DatabaseDep):
    with database.write() as connection:
        if data.contact_id is not None:
            queries.get_or_404(connection, contacts, data.contact_id, "Contact")
        else:
            queries.get_or_404(connection, deals, data.deal_id, "Deal")
        values = data.model_dump() | {"happened_at": _stored_time(data.happened_at)}
        result = connection.execute(insert(activities).values(values))
        return _one(connection, result.inserted_primary_key[0])


@router.put("/{activity_id}", response_model=schemas.Activity)
def edit_activity(activity_id: schemas.Id, data: schemas.ActivityUpdate, database: DatabaseDep):
    with database.write() as connection:
        activity = _one(connection, activity_id)
        if activity["type"] == "stage":
            raise HTTPException(409, "Stage entries can't be edited. You can delete them.")
        values = data.model_dump() | {"happened_at": _stored_time(data.happened_at)}
        if data.follow_up_date != activity["follow_up_date"]:
            values["done"] = False  # a new date is a new thing to do
        connection.execute(
            update(activities).where(activities.c.id == activity_id).values(values)
        )
        return _one(connection, activity_id)


@router.put("/{activity_id}/done", response_model=schemas.Activity)
def mark_done(activity_id: schemas.Id, data: schemas.ActivityDone, database: DatabaseDep):
    with database.write() as connection:
        if _one(connection, activity_id)["follow_up_date"] is None:
            raise HTTPException(422, "This activity has no follow-up.")
        connection.execute(
            update(activities).where(activities.c.id == activity_id).values(done=data.done)
        )
        return _one(connection, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: schemas.Id, database: DatabaseDep):
    with database.write() as connection:
        _one(connection, activity_id)
        connection.execute(delete(activities).where(activities.c.id == activity_id))
