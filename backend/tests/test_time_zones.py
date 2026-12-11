""" "Today" is the date where the person asking is (R48)."""

from datetime import UTC, datetime

import pytest
from app.crm import rules

LONDON, TOKYO, LOS_ANGELES = "Europe/London", "Asia/Tokyo", "America/Los_Angeles"

# In UTC it is 11:30pm on the 8th, and already the 9th in Tokyo
EVENING_OF_THE_8TH = datetime(2026, 12, 8, 23, 30, tzinfo=UTC)
# In UTC it is 2am on the 9th, and still the 8th in Los Angeles
NIGHT_OF_THE_9TH = datetime(2026, 12, 9, 2, 0, tzinfo=UTC)


@pytest.fixture
def at(client, monkeypatch):
    """It is now this instant, and the request comes from this time zone."""

    def set_to(instant: datetime, zone: str | None) -> None:
        monkeypatch.setattr(rules, "now", lambda: instant)
        client.headers.pop("X-Time-Zone", None)
        if zone is not None:
            client.headers["X-Time-Zone"] = zone

    return set_to


@pytest.fixture
def jane(records):
    return records.contact(records.organization())


def dashboard(client) -> dict:
    return client.get("/api/dashboard").json()


@pytest.mark.parametrize(
    "instant, zone, today, late, due",
    [
        (EVENING_OF_THE_8TH, LONDON, "2026-12-08", False, "today"),
        (EVENING_OF_THE_8TH, TOKYO, "2026-12-09", True, "overdue"),
        (EVENING_OF_THE_8TH, LOS_ANGELES, "2026-12-08", False, "today"),
        (NIGHT_OF_THE_9TH, LONDON, "2026-12-09", True, "overdue"),
        (NIGHT_OF_THE_9TH, LOS_ANGELES, "2026-12-08", False, "today"),
    ],
)
def test_late_and_follow_ups_are_judged_by_the_senders_date(client, records, jane, at, instant, zone, today, late, due):
    deal = records.deal(jane, close_date="2026-12-08")
    records.activity(jane, follow_up_date="2026-12-08")
    at(instant, zone)

    assert records.get("deals", deal)["is_late"] is late
    shown = dashboard(client)
    assert shown["today"] == today
    assert [f["follow_up_status"] for f in shown["follow_ups"]] == [due]


@pytest.mark.parametrize(
    "instant, zone, month, won",
    [
        (datetime(2026, 12, 31, 23, 30, tzinfo=UTC), LONDON, "2026-12-01", 10_000),
        (datetime(2026, 12, 31, 23, 30, tzinfo=UTC), TOKYO, "2027-01-01", 0),
        (datetime(2027, 1, 1, 2, 0, tzinfo=UTC), LONDON, "2027-01-01", 0),
        (datetime(2027, 1, 1, 2, 0, tzinfo=UTC), LOS_ANGELES, "2026-12-01", 10_000),
    ],
)
def test_the_dashboards_month_is_the_senders(client, records, jane, at, instant, zone, month, won):
    records.deal(jane, stage="won", close_date="2026-12-08")
    at(instant, zone)

    shown = dashboard(client)

    assert shown["months"][-1]["month"] == month
    assert shown["won_this_month"] == won


@pytest.mark.parametrize("zone, closed", [(LOS_ANGELES, "2026-12-08"), (TOKYO, "2026-12-09")])
def test_a_win_is_dated_where_the_person_is(records, jane, at, zone, closed):
    deal = records.deal(jane)
    at(EVENING_OF_THE_8TH, zone)
    assert records.move(deal, "won").json()["close_date"] == closed


@pytest.mark.parametrize(
    "zone",
    [None, "", "Mars/Olympus_Mons", "America", "../../etc/passwd", "/etc/localtime", "Europe/" + "x" * 300],
    ids=["none", "empty", "unknown", "a folder", "climbing", "a full path", "too long"],
)
def test_without_a_time_zone_it_knows_the_date_is_utcs(client, at, zone):
    at(EVENING_OF_THE_8TH, zone)
    assert dashboard(client)["today"] == "2026-12-08"


# Chrome still sends these old names for India and Ukraine, which a computer's own time zone data may lack
OLD_NAMES = ["Asia/Calcutta", "Europe/Kiev"]


@pytest.mark.parametrize("zone", OLD_NAMES)
def test_the_old_names_browsers_still_send_are_known(client, records, jane, at, zone):
    deal = records.deal(jane, close_date="2026-12-09")
    at(EVENING_OF_THE_8TH, zone)

    assert dashboard(client)["today"] == "2026-12-09"
    assert records.edit_deal(deal, stage="won", close_date="2026-12-09").status_code == 200


def test_one_persons_time_zone_does_not_carry_over_to_the_next(client, at):
    at(EVENING_OF_THE_8TH, TOKYO)
    assert dashboard(client)["today"] == "2026-12-09"
    at(EVENING_OF_THE_8TH, None)
    assert dashboard(client)["today"] == "2026-12-08"


@pytest.fixture
def won_in_tokyo(records, jane, at):
    """A deal won on the 9th in Tokyo, which is tomorrow to someone in Los Angeles."""
    at(EVENING_OF_THE_8TH, TOKYO)
    deal = records.deal(jane, stage="won", close_date="2026-12-09")
    at(EVENING_OF_THE_8TH, LOS_ANGELES)
    return deal


def test_a_saved_date_that_is_still_tomorrow_here_can_be_saved_again(records, won_in_tokyo):
    response = records.edit_deal(won_in_tokyo, name="Renamed", close_date="2026-12-09")
    assert (response.status_code, response.json()["close_date"]) == (200, "2026-12-09")
    assert records.edit_deal(won_in_tokyo, name="Renamed again").status_code == 200


def test_a_new_date_in_the_future_here_is_refused(records, won_in_tokyo):
    assert records.edit_deal(won_in_tokyo, close_date="2026-12-10").status_code == 422


@pytest.mark.parametrize("stage", ["won", "lost"])
@pytest.mark.parametrize("close_date", ["2027-01-15", "2026-12-09"], ids=["the expected date", "tomorrow"])
def test_closing_with_a_date_in_the_future_here_is_refused(records, jane, at, stage, close_date):
    deal = records.deal(jane, close_date="2027-01-15")
    at(EVENING_OF_THE_8TH, LOS_ANGELES)
    assert records.edit_deal(deal, stage=stage, close_date=close_date).status_code == 422
