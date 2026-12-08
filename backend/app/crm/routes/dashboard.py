from fastapi import APIRouter

from app.crm import queries, rules, schemas
from app.crm.tables import activities
from app.db import DatabaseDep

router = APIRouter(prefix="/dashboard")


@router.get("", response_model=schemas.Dashboard)
def dashboard(database: DatabaseDep):
    today = rules.today()
    with database.read() as connection:
        deals = queries.find_deals(connection)
        recent = queries.find_activities(connection, limit=10)
        follow_ups = queries.find_activities(
            connection,
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            order=(activities.c.follow_up_date, activities.c.happened_at, activities.c.id),
        )
    stages = rules.stage_totals(deals)
    months = rules.won_by_month(deals, today)
    return {
        "today": today,
        "open_value": sum(stage["value"] for stage in stages),
        "expected_revenue": sum(stage["expected"] for stage in stages),
        "won_this_month": months[-1]["value"],
        "won_last_12_months": sum(month["value"] for month in months),
        "months": months,
        "stages": stages,
        "funnel": rules.funnel(deals),
        "recent": recent,
        "follow_ups": follow_ups,
    }
