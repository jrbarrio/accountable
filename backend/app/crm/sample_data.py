"""Sample records for a consulting and agency business. Every name and company is invented.

Dates are worked out from the moment of loading, so the data always looks current.
"""

import calendar
from datetime import date, datetime, time, timedelta, timezone

from sqlalchemy import insert

from app.crm import rules
from app.crm.tables import activities, contacts, deals, organizations

# name, web domain, industry, notes
ORGANIZATIONS = [
    ("Slate & Pine Hotels", "slateandpine.example", "Hospitality", "Nine hotels. Busiest from May to September."),
    ("Orchard Retail", "orchardretail.example", "Retail", "Home and garden stores, growing online."),
    ("Ironbridge Works", "ironbridgeworks.example", "Manufacturing", "Two plants. Slow to sign, loyal once they do."),
    ("Lumen Credit Union", "lumencu.example", "Financial services", "Compliance reviews every supplier."),
    ("Foxglove Trust", "foxglovetrust.example", "Non-profit", "Met at a charity sector event. No contact yet."),
    ("Meridian Schools", "meridianschools.example", "Education", "Budgets are set each spring."),
    ("Kestrel Freight", "kestrelfreight.example", "Logistics", ""),
    ("Juniper Health", "juniperhealth.example", "Healthcare", "Long-standing client."),
    ("Brightwater Energy", "brightwater.example", "Energy", ""),
    ("Tideway Software", "tideway.example", "Software", "Prefers short, fixed-price projects."),
    ("Castellan Foods", "castellanfoods.example", "Food and drink", ""),
    ("Harbor & Finch", "harborfinch.example", "Professional services", "Architecture practice."),
]

# name, organization, job title, status
CONTACTS = [
    ("Elena Duarte", "Slate & Pine Hotels", "Marketing director", "customer"),
    ("Owen Pratt", "Slate & Pine Hotels", "Operations manager", "lead"),
    ("Nadia Karim", "Slate & Pine Hotels", "Digital lead", "lead"),
    ("Marcus Bell", "Orchard Retail", "Head of marketing", "qualified"),
    ("Joanne Li", "Orchard Retail", "E-commerce manager", "customer"),
    ("Victor Hale", "Orchard Retail", "Finance director", "lead"),
    ("Tom Okafor", "Ironbridge Works", "Operations director", "qualified"),
    ("Greta Lindqvist", "Ironbridge Works", "IT manager", "customer"),
    ("Sam Whitfield", "Ironbridge Works", "Plant manager", "lead"),
    ("Hana Sato", "Lumen Credit Union", "Chief digital officer", "customer"),
    ("Daniel Ortiz", "Lumen Credit Union", "Product owner", "customer"),
    ("Ruth Adeyemi", "Lumen Credit Union", "Compliance lead", "qualified"),
    ("Chris Nolan", "Lumen Credit Union", "Member services manager", "lead"),
    ("Angela Brooks", "Meridian Schools", "Head of communications", "customer"),
    ("Peter Osei", "Meridian Schools", "IT director", "qualified"),
    ("Lucy Chen", "Meridian Schools", "Admissions manager", "customer"),
    ("Rafael Moreno", "Kestrel Freight", "Managing director", "qualified"),
    ("Ingrid Voss", "Kestrel Freight", "Fleet manager", "customer"),
    ("Kofi Mensah", "Kestrel Freight", "Operations analyst", "lead"),
    ("Priya Raman", "Juniper Health", "Programme director", "customer"),
    ("Ben Carter", "Juniper Health", "Clinical lead", "customer"),
    ("Sofia Rossi", "Juniper Health", "Procurement manager", "lead"),
    ("Ahmed Farouk", "Juniper Health", "Digital manager", "qualified"),
    ("Laura Kim", "Brightwater Energy", "Customer director", "customer"),
    ("Neil Dawson", "Brightwater Energy", "Product manager", "qualified"),
    ("Fatima Noor", "Brightwater Energy", "Billing lead", "qualified"),
    ("Jamie Rivera", "Tideway Software", "VP of product", "customer"),
    ("Mei Tanaka", "Tideway Software", "Design lead", "qualified"),
    ("Oscar Berg", "Tideway Software", "Chief technology officer", "customer"),
    ("Helen Ward", "Castellan Foods", "Commercial director", "customer"),
    ("Mateo Silva", "Castellan Foods", "Brand manager", "customer"),
    ("Yara Haddad", "Castellan Foods", "Supply chain lead", "qualified"),
    ("Simon Achebe", "Harbor & Finch", "Partner", "qualified"),
    ("Clara Novak", "Harbor & Finch", "Studio manager", "customer"),
    ("Dana Whitmore", "Harbor & Finch", "Office coordinator", "lead"),
]

# Open deals: name, contact, stage, value, days until close (negative is late),
# days since the last stage change, probability if set by hand
OPEN_DEALS = [
    ("Booking journey redesign", "Nadia Karim", "new", 28_000, 52, None, None),
    ("Spring campaign plan", "Marcus Bell", "new", 18_000, -4, None, None),
    ("Plant floor dashboard", "Sam Whitfield", "new", 36_000, 73, None, None),
    ("Member app discovery", "Daniel Ortiz", "new", 14_000, 31, None, None),
    ("Alumni giving review", "Angela Brooks", "new", 9_500, 38, None, None),
    ("Parent portal audit", "Peter Osei", "new", 7_500, 59, None, None),
    ("Route planning study", "Ingrid Voss", "qualified", 42_000, 45, 41, None),
    ("Patient site refresh", "Ahmed Farouk", "qualified", 31_000, 10, 39, None),
    ("Tariff explainer site", "Neil Dawson", "qualified", 12_500, -7, 52, None),
    ("Onboarding redesign", "Mei Tanaka", "qualified", 38_000, 35, 19, None),
    ("Trade portal scoping", "Yara Haddad", "qualified", 24_000, 66, 16, None),
    ("CRM rollout", "Tom Okafor", "proposal", 88_000, 42, 27, None),
    ("Warehouse process review", "Rafael Moreno", "proposal", 54_000, 14, 18, None),
    ("Intranet rebuild", "Peter Osei", "proposal", 33_000, -11, 46, None),
    ("Loyalty scheme design", "Joanne Li", "proposal", 47_000, 28, 36, 40),
    ("Brand refresh", "Simon Achebe", "proposal", 26_000, 7, 32, None),
    ("Data quality audit", "Ruth Adeyemi", "proposal", 16_500, 22, 0, None),
    ("Ordering app build", "Helen Ward", "negotiation", 96_000, 37, 12, None),
    ("Annual support retainer", "Priya Raman", "negotiation", 72_000, 9, 23, None),
    ("Analytics setup", "Jamie Rivera", "negotiation", 21_000, -5, 26, None),
    ("Billing system advice", "Fatima Noor", "negotiation", 44_000, 15, 17, 85),
    ("Guest email programme", "Elena Duarte", "negotiation", 19_000, 3, 14, None),
]

# Closed deals: name, contact, value, (months ago, day of month), stage it was lost from
WON_DEALS = [
    ("Claims portal phase 1", "Hana Sato", 48_000, (0, 2)),
    ("Packaging refresh", "Mateo Silva", 33_000, (1, 25)),
    ("Accessibility fixes", "Daniel Ortiz", 27_000, (1, 17)),
    ("Care pathway mapping", "Ben Carter", 52_000, (1, 6)),
    ("Support desk redesign", "Oscar Berg", 64_000, (2, 19)),
    ("Menu photography", "Elena Duarte", 28_000, (3, 29)),
    ("ERP selection support", "Greta Lindqvist", 45_000, (3, 8)),
    ("Bursary fund site", "Angela Brooks", 19_000, (4, 20)),
    ("Energy usage portal", "Laura Kim", 38_000, (5, 16)),
    ("Store locator rebuild", "Joanne Li", 31_000, (6, 3)),
    ("Admissions campaign", "Lucy Chen", 22_000, (7, 12)),
    ("Online ordering study", "Helen Ward", 42_000, (8, 15)),
    ("Fleet reporting", "Ingrid Voss", 36_000, (9, 26)),
    ("Staff app prototype", "Priya Raman", 12_000, (9, 4)),
    ("Pricing page tests", "Jamie Rivera", 24_000, (10, 17)),
    ("Website rebuild", "Clara Novak", 18_000, (11, 21)),
]
LOST_DEALS = [
    ("Video series", "Clara Novak", 15_000, (1, 30), "proposal"),
    ("Procurement review", "Tom Okafor", 58_000, (2, 2), "negotiation"),
    ("Student app", "Peter Osei", 41_000, (3, 11), "qualified"),
    ("Rebrand pitch", "Marcus Bell", 65_000, (5, 30), "proposal"),
    ("Chat support trial", "Neil Dawson", 11_000, (6, 18), "new"),
    ("Dispatch tool", "Kofi Mensah", 29_000, (7, 7), "qualified"),
    ("Event site", "Simon Achebe", 8_000, (8, 2), "new"),
]

# type, deal or contact, days ago, hour, description, follow-up in days from today, done
ACTIVITIES = [
    ("call", "Annual support retainer", 0, 10, "Priya wants the retainer to start next month", None, False),
    ("email", "Warehouse process review", 1, 15, "Sent the revised timeline", None, False),
    ("note", "Marcus Bell", 1, 9, "Budget approved for the first phase only", None, False),
    ("call", "Analytics setup", 4, 14, "Left a voicemail about the scope", None, False),
    ("email", "Elena Duarte", 6, 11, "Shared the discovery summary", None, False),
    ("call", "Hana Sato", 11, 13, "Agreed to a second workshop", None, False),
    # Follow-ups: three overdue, two due today, six upcoming
    ("note", "Brand refresh", 15, 10, "Send the revised quote", -7, False),
    ("call", "Priya Raman", 14, 11, "Call back about support hours", -5, False),
    ("email", "Analytics setup", 13, 16, "Chase the signed scope", -3, False),
    ("call", "Marcus Bell", 13, 10, "Confirm the workshop date", 0, False),
    ("note", "CRM rollout", 16, 9, "Share two case studies", 0, False),
    ("note", "Warehouse process review", 17, 14, "Walk through the proposal", 1, False),
    ("call", "Elena Duarte", 18, 15, "Ask about budget sign-off", 2, False),
    ("email", "Annual support retainer", 19, 12, "Agree the contract start date", 3, False),
    ("note", "Tom Okafor", 20, 10, "Send meeting notes", 6, False),
    ("email", "Ordering app build", 21, 11, "Check the legal comments", 8, False),
    ("call", "Hana Sato", 22, 14, "Book the quarterly review", 13, False),
    # Earlier history
    ("email", "Spring campaign plan", 23, 10, "Sent first campaign ideas", None, False),
    ("call", "Tom Okafor", 24, 10, "Walked through how they sell today", None, False),
    ("note", "Nadia Karim", 24, 9, "New in the role and keen to make a mark", None, False),
    ("call", "Booking journey redesign", 25, 13, "First call about the booking journey", None, False),
    ("email", "CRM rollout", 26, 9, "Sent the proposal and a draft plan", None, False),
    ("email", "Annual support retainer", 27, 10, "Sent two retainer options", None, False),
    ("note", "Ordering app build", 28, 17, "Legal want a liability cap in the contract", None, False),
    ("note", "Ahmed Farouk", 29, 15, "Met at a health technology meetup", None, False),
    ("call", "Rafael Moreno", 30, 11, "Interested in a wider review next year", None, False),
    ("email", "Brand refresh", 31, 14, "Shared three recent identity projects", None, False),
    ("call", "Loyalty scheme design", 33, 10, "Finance asked for a cheaper first phase", None, False),
    ("call", "Analytics setup", 34, 11, "Scope agreed apart from reporting", None, False),
    ("note", "Helen Ward", 35, 12, "Signs off anything over $50,000", None, False),
    ("email", "Patient site refresh", 37, 9, "Confirmed that accessibility is a must", None, False),
    ("call", "Mei Tanaka", 38, 16, "Asked to see our onboarding work", None, False),
    ("call", "Route planning study", 40, 15, "Asked for a fixed price option", None, False),
    ("email", "Fatima Noor", 42, 12, "Sent a short note on billing options", None, False),
    ("note", "Intranet rebuild", 44, 16, "Waiting for the school board to meet", None, False),
    ("call", "Claims portal phase 1", 45, 10, "Agreed the scope of phase one", -40, True),
    ("call", "CRM rollout", 48, 10, "Operations team described what they need", None, False),
    ("email", "Ben Carter", 50, 11, "Sent the final report", -45, True),
    ("call", "Support desk redesign", 70, 14, "Booked the kickoff with the support team", None, False),
    ("note", "Greta Lindqvist", 95, 10, "Prefers email to phone calls", None, False),
    ("email", "Laura Kim", 160, 9, "Thanked them for the referral", None, False),
]


def _month_date(on: date, months_ago: int, day: int) -> date:
    """A day in an earlier month, never in the future."""
    month = rules.months_ending(on, months_ago + 1)[0]
    last = on.day if months_ago == 0 else calendar.monthrange(month.year, month.month)[1]
    return month.replace(day=min(day, last))


def _slug(text: str) -> str:
    return text.lower().replace(" ", ".")


def load(connection, now: datetime) -> None:
    """Add the sample records to empty tables. `now` is the local time of loading."""
    on = now.date()

    def add(table, **values) -> int:
        return connection.execute(insert(table).values(**values)).inserted_primary_key[0]

    def log(kind, description, day: date, hour: int, **values) -> None:
        happened = min(datetime.combine(day, time(hour)), now)
        add(
            activities,
            type=kind,
            description=description,
            happened_at=happened.astimezone(timezone.utc).replace(tzinfo=None),
            **values,
        )

    organization_ids, domains = {}, {}
    for name, domain, industry, notes in ORGANIZATIONS:
        organization_ids[name] = add(
            organizations, name=name, website=domain, industry=industry, notes=notes
        )
        domains[name] = domain

    contact_ids, employers = {}, {}
    for number, (name, organization, job_title, status) in enumerate(CONTACTS, start=1):
        contact_ids[name] = add(
            contacts,
            organization_id=organization_ids[organization],
            name=name,
            email=f"{_slug(name)}@{domains[organization]}",
            phone=f"(415) 555-{100 + number:04d}",
            job_title=job_title,
            status=status,
        )
        employers[name] = organization_ids[organization]

    deal_ids, positions = {}, {}

    def add_deal(name, contact, stage, value, **values) -> int:
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        deal_ids[name] = add(
            deals,
            name=name,
            organization_id=employers[contact],
            contact_id=contact_ids[contact],
            stage=stage,
            value=value,
            position=position,
            **values,
        )
        return deal_ids[name]

    for name, contact, stage, value, due_in, moved_ago, probability in OPEN_DEALS:
        deal_id = add_deal(
            name,
            contact,
            stage,
            value,
            probability=rules.USUAL_PROBABILITY[stage] if probability is None else probability,
            close_date=on + timedelta(days=due_in),
            last_open_stage=stage,
        )
        if moved_ago is not None:
            before = rules.OPEN_STAGES[rules.OPEN_STAGES.index(stage) - 1]
            log("stage", rules.stage_entry(before, stage), on - timedelta(days=moved_ago), 11,
                deal_id=deal_id)

    closed = [(*deal, "won") for deal in WON_DEALS]
    closed += [(*deal[:4], "lost", deal[4]) for deal in LOST_DEALS]
    for record in closed:
        name, contact, value, (months_ago, day), stage = record[:5]
        lost_from = record[5] if stage == "lost" else "negotiation"
        closed_on = _month_date(on, months_ago, day)
        deal_id = add_deal(
            name,
            contact,
            stage,
            value,
            probability=rules.USUAL_PROBABILITY[stage],
            close_date=closed_on,
            previous_close_date=closed_on + timedelta(days=14),
            last_open_stage=lost_from,
        )
        log("stage", rules.stage_entry(lost_from, stage), closed_on, 16, deal_id=deal_id)

    for kind, subject, days_ago, hour, description, follow_up_in, done in ACTIVITIES:
        parent = (
            {"deal_id": deal_ids[subject]}
            if subject in deal_ids
            else {"contact_id": contact_ids[subject]}
        )
        log(
            kind,
            description,
            on - timedelta(days=days_ago),
            hour,
            follow_up_date=None if follow_up_in is None else on + timedelta(days=follow_up_in),
            done=done,
            **parent,
        )
