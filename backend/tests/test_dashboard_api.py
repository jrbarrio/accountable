from datetime import date

import pytest

from app.crm import rules


@pytest.fixture
def jane(records):
    return records.contact(records.organization())


def dashboard(client):
    return client.get("/api/dashboard").json()


def test_an_empty_database_gives_zeros(client):
    """R38"""
    figures = dashboard(client)
    for name in ("open_value", "expected_revenue", "won_this_month", "won_last_12_months"):
        assert figures[name] == 0
    assert [m["value"] for m in figures["months"]] == [0] * 12
    assert [s["count"] for s in figures["stages"]] == [0] * 4
    assert [f["value"] for f in figures["funnel"]] == [0] * 5
    assert figures["recent"] == figures["follow_ups"] == []


def test_headline_figures_stages_and_funnel(client, records, jane):
    """R33, R35, R36"""
    records.deal(jane, "A", stage="new", value=1_000)
    records.deal(jane, "B", stage="proposal", value=20_000)
    records.deal(jane, "C", stage="proposal", value=15_555, probability=33)
    records.deal(jane, "D", stage="won", value=300_000, close_date="2026-12-02")
    records.deal(jane, "E", stage="won", value=400_000, close_date="2026-06-30")
    lost = records.deal(jane, "F", stage="negotiation", value=5_000_000)
    records.move(lost, "lost")

    figures = dashboard(client)

    assert figures["open_value"] == 36_555
    assert figures["expected_revenue"] == 100 + 10_000 + 5_133
    assert figures["won_this_month"] == 300_000
    assert figures["won_last_12_months"] == 700_000
    assert figures["stages"][2] == {
        "stage": "proposal",
        "count": 2,
        "value": 35_555,
        "expected": 15_133,
    }
    assert [f["value"] for f in figures["funnel"]] == [
        5_736_555,  # every deal
        5_735_555,  # all but A
        5_735_555,
        5_700_000,  # D, E and the lost one
        700_000,  # D and E
    ]


def test_twelve_months_across_a_new_year(client, records, jane, monkeypatch):
    """R34"""
    records.deal(jane, "Too old", stage="won", value=1, close_date="2026-02-28")
    records.deal(jane, "Oldest", stage="won", value=10, close_date="2026-03-01")
    records.deal(jane, "Last year", stage="won", value=100, close_date="2026-11-20")
    records.deal(jane, "Also then", stage="won", value=1_000, close_date="2026-11-02")
    records.deal(jane, "Lost then", stage="lost", value=10_000, close_date="2026-11-02")
    monkeypatch.setattr(rules, "today", lambda: date(2027, 2, 14))

    months = dashboard(client)["months"]

    assert [m["month"] for m in months][0] == "2026-03-01"
    assert [m["month"] for m in months][-1] == "2027-02-01"
    by_month = {m["month"]: (m["count"], m["value"]) for m in months}
    assert by_month["2026-03-01"] == (1, 10)
    assert by_month["2026-11-01"] == (2, 1_100)
    assert sum(m["value"] for m in months) == 1_110


def test_ten_recent_activities_and_every_open_follow_up(client, records, jane):
    """R37"""
    for day in range(1, 8):
        records.activity(
            contact=jane,
            description=f"Day {day}",
            happened_at=f"2026-12-0{day}T10:00:00Z",
            follow_up_date=f"2026-12-{20 - day}",
        )
    for number in range(8):
        records.activity(
            contact=jane,
            description=f"Older {number}",
            happened_at=f"2026-11-0{number + 1}T10:00:00Z",
            follow_up_date="2026-12-01",
        )

    figures = dashboard(client)

    assert len(figures["recent"]) == 10
    assert figures["recent"][0]["description"] == "Day 7"
    assert len(figures["follow_ups"]) == 15
    dates = [f["follow_up_date"] for f in figures["follow_ups"]]
    assert dates == sorted(dates)


def test_winning_a_deal_and_adding_a_follow_up_change_the_figures(client, records, jane):
    """R38"""
    deal = records.deal(jane, value=25_000, stage="negotiation")
    before = dashboard(client)

    records.move(deal, "won")
    records.activity(contact=jane, follow_up_date="2026-12-08")
    after = dashboard(client)

    assert after["open_value"] == before["open_value"] - 25_000
    assert after["won_this_month"] == before["won_this_month"] + 25_000
    assert after["months"][-1]["count"] == 1
    assert after["recent"][0]["description"] == "Moved from Negotiation to Won"
    assert [f["follow_up_status"] for f in after["follow_ups"]] == ["today"]
