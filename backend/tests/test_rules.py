from datetime import date

import pytest

from app.crm import rules

TODAY = date(2026, 12, 8)
EXPECTED = date(2027, 1, 20)


def deal(stage="proposal", close_date=EXPECTED, previous_close_date=None):
    return {"stage": stage, "close_date": close_date, "previous_close_date": previous_close_date}


def test_stages_and_their_usual_probabilities():
    """R19"""
    assert rules.STAGES == ("new", "qualified", "proposal", "negotiation", "won", "lost")
    assert [rules.USUAL_PROBABILITY[s] for s in rules.STAGES] == [10, 25, 50, 75, 100, 0]


def test_new_stage_gives_its_usual_probability_unless_one_is_sent():
    """R20"""
    assert rules.stage_change(deal(), "negotiation", TODAY)["probability"] == 75
    assert rules.stage_change(deal(), "negotiation", TODAY, probability=60)["probability"] == 60
    assert rules.stage_change(deal(), "lost", TODAY, probability=0)["probability"] == 0


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_closing_sets_today_and_remembers_the_expected_date(closed):
    """R21"""
    change = rules.stage_change(deal(), closed, TODAY)
    assert change["close_date"] == TODAY
    assert change["previous_close_date"] == EXPECTED


def test_a_date_sent_with_closing_is_used():
    """R21"""
    change = rules.stage_change(deal(), "won", TODAY, close_date=date(2026, 12, 1))
    assert change["close_date"] == date(2026, 12, 1)
    assert change["previous_close_date"] == EXPECTED


def test_won_to_lost_keeps_the_expected_date():
    """R21"""
    change = rules.stage_change(deal("won", TODAY, EXPECTED), "lost", TODAY)
    assert "previous_close_date" not in change
    assert change["close_date"] == TODAY


def test_reopening_restores_the_expected_date():
    """R21"""
    change = rules.stage_change(deal("won", TODAY, EXPECTED), "negotiation", TODAY)
    assert change["close_date"] == EXPECTED
    assert change["previous_close_date"] is None


def test_a_deal_created_closed_has_no_date_to_restore():
    """R21: the date it has stays."""
    closed_on = date(2026, 11, 2)
    change = rules.stage_change(deal("lost", closed_on, None), "qualified", TODAY)
    assert change["close_date"] == closed_on


def test_moving_between_open_stages_leaves_the_date_alone():
    change = rules.stage_change(deal(), "qualified", TODAY)
    assert "close_date" not in change
    assert change["last_open_stage"] == "qualified"


def test_stage_entry_wording():
    """R23"""
    assert rules.stage_entry("proposal", "negotiation") == "Moved from Proposal to Negotiation"


@pytest.mark.parametrize(
    "stage, close_date, late",
    [
        ("new", date(2026, 12, 7), True),
        ("negotiation", date(2026, 11, 1), True),
        ("proposal", TODAY, False),
        ("proposal", date(2026, 12, 9), False),
        ("won", date(2026, 11, 1), False),
        ("lost", date(2026, 11, 1), False),
    ],
)
def test_late_means_open_and_past_its_close_date(stage, close_date, late):
    """R24"""
    assert rules.is_late(stage, close_date, TODAY) is late


def test_expected_revenue_rounds_half_up():
    """R28"""
    assert rules.expected_revenue(5, 50) == 3  # 2.5
    assert rules.expected_revenue(25, 10) == 3  # 2.5
    assert rules.expected_revenue(24, 10) == 2
    assert rules.expected_revenue(12_345, 33) == 4_074  # 4073.85


def test_totals_add_the_rounded_figures():
    """R28, R38"""
    deals = [{"stage": "proposal", "value": 5, "probability": 50} for _ in range(3)]
    proposal = rules.stage_totals(deals)[2]
    assert proposal == {"stage": "proposal", "count": 3, "value": 15, "expected": 9}  # not 8


def test_stage_totals_cover_only_open_stages():
    """R28, R35"""
    totals = rules.stage_totals([{"stage": "won", "value": 100, "probability": 100}])
    assert [t["stage"] for t in totals] == list(rules.OPEN_STAGES)
    assert sum(t["value"] for t in totals) == 0


def test_a_new_deal_starts_its_funnel_history():
    assert rules.first_open_stage("proposal") == "proposal"
    assert rules.first_open_stage("won") == "new"
    assert rules.first_open_stage("lost") == "new"


@pytest.mark.parametrize(
    "stage, last_open_stage, reach",
    [
        ("qualified", "qualified", "qualified"),
        ("won", "negotiation", "won"),
        ("lost", "proposal", "proposal"),
        ("lost", "negotiation", "negotiation"),  # won, then lost: no longer counts as won
        ("lost", "new", "new"),  # created as lost
    ],
)
def test_funnel_reach(stage, last_open_stage, reach):
    """R36"""
    assert rules.funnel_reach(stage, last_open_stage) == reach


def test_funnel_counts_a_deal_at_every_stage_up_to_its_reach():
    """R36"""
    deals = [
        {"stage": "new", "last_open_stage": "new", "value": 1},
        {"stage": "proposal", "last_open_stage": "proposal", "value": 10},
        {"stage": "won", "last_open_stage": "negotiation", "value": 100},
        {"stage": "lost", "last_open_stage": "qualified", "value": 1000},
    ]
    assert rules.funnel(deals) == [
        {"stage": "new", "value": 1111},
        {"stage": "qualified", "value": 1110},
        {"stage": "proposal", "value": 110},
        {"stage": "negotiation", "value": 100},
        {"stage": "won", "value": 100},
    ]


def test_twelve_months_cross_the_new_year():
    """R34"""
    months = rules.months_ending(date(2027, 2, 14))
    assert len(months) == 12
    assert months[0] == date(2026, 3, 1)
    assert months[-1] == date(2027, 2, 1)


@pytest.mark.parametrize(
    "due, status",
    [(date(2026, 12, 7), "overdue"), (TODAY, "today"), (date(2026, 12, 9), "upcoming")],
)
def test_follow_up_groups(due, status):
    """R32"""
    assert rules.follow_up_status(due, TODAY) == status
