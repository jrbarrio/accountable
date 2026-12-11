"""What the API accepts and returns."""

from datetime import UTC, date, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]

# SQLite's integers are 64 bits, and a bigger one would fail inside the database.
Id = Annotated[int, Field(ge=-(2**63), le=2**63 - 1)]
Name = Annotated[str, Field(min_length=1, max_length=200)]
Short = Annotated[str, Field(max_length=200)]
Long = Annotated[str, Field(max_length=5000)]
Dollars = Annotated[int, Field(ge=0, le=1_000_000_000_000)]
Percent = Annotated[int, Field(ge=0, le=100)]
# A year typed as "27" arrives as 0027. Only input is checked, so a saved record always loads.
Day = Annotated[date, Field(ge=date(1900, 1, 1))]
Moment = Annotated[AwareDatetime, Field(ge=datetime(1900, 1, 1, tzinfo=UTC))]

# Stored in UTC without a zone, so say so on the way out.
UtcDateTime = Annotated[datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=UTC))]


def _no_nul(value):
    """Refuses text with a NUL character, which Postgres can't hold."""
    if isinstance(value, str) and "\0" in value:
        raise ValueError("Text can't contain a NUL character.")
    return value


# What is typed in the top bar's search box
SearchText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200), AfterValidator(_no_nul)
]


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    _text_can_be_stored = field_validator("*")(_no_nul)


class OrganizationIn(Input):
    name: Name
    website: Short = ""
    industry: Short = ""
    notes: Long = ""


class ContactIn(Input):
    organization_id: Id
    name: Name
    status: Status
    email: Short = ""
    phone: Short = ""
    job_title: Short = ""


class DealFields(Input):
    name: Name
    organization_id: Id
    contact_id: Id
    stage: Stage
    value: Dollars


class DealIn(DealFields):
    probability: Percent
    close_date: Day


class DealUpdate(DealFields):
    # Left out, the stage rules decide, or the saved value stays if the stage does.
    probability: Percent | None = None
    close_date: Day | None = None


class DealMove(Input):
    stage: Stage
    position: Annotated[int, Field(ge=0)]


class ActivityUpdate(Input):
    type: LoggedType
    description: Annotated[str, Field(min_length=1, max_length=5000)]
    happened_at: Moment
    follow_up_date: Day | None = None


class ActivityIn(ActivityUpdate):
    contact_id: Id | None = None
    deal_id: Id | None = None

    @model_validator(mode="after")
    def one_parent(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Give a contact or a deal, not both.")
        return self


class ActivityDone(Input):
    done: bool


class Recorded(BaseModel):
    """Who added a record and who last changed it, as email addresses. Neither is set on sample data."""

    added_by: str | None
    changed_by: str | None


class Organization(Recorded):
    id: int
    name: str
    website: str
    industry: str
    notes: str


class OrganizationRow(Organization):
    contact_count: int
    open_deals: int
    open_value: int


class Contact(Recorded):
    id: int
    organization_id: int
    organization_name: str
    name: str
    email: str
    phone: str
    job_title: str
    status: Status


class Deal(Recorded):
    id: int
    name: str
    organization_id: int
    organization_name: str
    contact_id: int
    contact_name: str
    contact_organization_id: int
    contact_organization_name: str
    stage: Stage
    value: int
    probability: int
    expected_revenue: int
    close_date: date
    previous_close_date: date | None
    is_late: bool
    position: int


class Activity(Recorded):
    id: int
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    type: Literal["note", "call", "email", "stage"]
    description: str
    happened_at: UtcDateTime
    follow_up_date: date | None
    follow_up_status: Literal["overdue", "today", "upcoming"] | None
    done: bool


class OrganizationDetail(Organization):
    contacts: list[Contact]
    deals: list[Deal]
    delete_refusal: str | None


class ContactDetail(Contact):
    deals: list[Deal]
    activities: list[Activity]
    delete_refusal: str | None


class DealDetail(Deal):
    activities: list[Activity]
    delete_refusal: str | None


class MonthWon(BaseModel):
    month: date
    value: int
    count: int


class StageTotal(BaseModel):
    stage: Stage
    count: int
    value: int
    expected: int


class FunnelStage(BaseModel):
    stage: Stage
    value: int


class Dashboard(BaseModel):
    today: date
    open_value: int
    expected_revenue: int
    won_this_month: int
    won_last_12_months: int
    months: list[MonthWon]
    stages: list[StageTotal]
    funnel: list[FunnelStage]
    recent: list[Activity]
    follow_ups: list[Activity]


class OrganizationMatch(BaseModel):
    id: int
    name: str
    industry: str


class ContactMatch(BaseModel):
    id: int
    name: str
    organization_name: str


class DealMatch(BaseModel):
    id: int
    name: str
    organization_name: str
    stage: Stage


class Matches[Match](BaseModel):
    total: int  # how many there are, which may be more than are listed
    matches: list[Match]


class SearchResults(BaseModel):
    organizations: Matches[OrganizationMatch]
    contacts: Matches[ContactMatch]
    deals: Matches[DealMatch]
