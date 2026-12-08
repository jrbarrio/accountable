"""What the API accepts and returns."""

from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, ConfigDict, Field, model_validator

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]

Name = Annotated[str, Field(min_length=1, max_length=200)]
Short = Annotated[str, Field(max_length=200)]
Long = Annotated[str, Field(max_length=5000)]
Dollars = Annotated[int, Field(ge=0, le=1_000_000_000_000)]
Percent = Annotated[int, Field(ge=0, le=100)]

# Stored in UTC without a zone, so say so on the way out.
UtcDateTime = Annotated[
    datetime, AfterValidator(lambda d: d if d.tzinfo else d.replace(tzinfo=timezone.utc))
]


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class OrganizationIn(Input):
    name: Name
    website: Short = ""
    industry: Short = ""
    notes: Long = ""


class ContactIn(Input):
    organization_id: int
    name: Name
    status: Status
    email: Short = ""
    phone: Short = ""
    job_title: Short = ""


class DealIn(Input):
    name: Name
    organization_id: int
    contact_id: int
    stage: Stage
    value: Dollars
    probability: Percent
    close_date: date


class DealUpdate(DealIn):
    # Left out, the stage rules decide, or the saved value stays if the stage does.
    probability: Percent | None = None
    close_date: date | None = None


class DealMove(Input):
    stage: Stage
    position: Annotated[int, Field(ge=0)]


class ActivityUpdate(Input):
    type: LoggedType
    description: Annotated[str, Field(min_length=1, max_length=5000)]
    happened_at: AwareDatetime
    follow_up_date: date | None = None


class ActivityIn(ActivityUpdate):
    contact_id: int | None = None
    deal_id: int | None = None

    @model_validator(mode="after")
    def one_parent(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Give a contact or a deal, not both.")
        return self


class ActivityDone(Input):
    done: bool


class Organization(BaseModel):
    id: int
    name: str
    website: str
    industry: str
    notes: str


class OrganizationRow(Organization):
    contact_count: int
    open_deals: int
    open_value: int


class Contact(BaseModel):
    id: int
    organization_id: int
    organization_name: str
    name: str
    email: str
    phone: str
    job_title: str
    status: Status


class Deal(BaseModel):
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


class Activity(BaseModel):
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
