"""Sample data (spec 2.5) and the reset (npm run seed).

Every date is an offset from the day the reset runs, so "won last month" and "due this week" stay true.
The reset empties the tables and refills them in one transaction, in the same database file.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta

import sys

from sqlalchemy import Connection, Engine, delete, func, insert, select

from backend import clock
from backend.db import get_engine
from backend.rules import STAGE_CHANGE, stage_change_text, usual_probability
from backend.tables import activities, contacts, deals, metadata, organizations

# (name, website, industry, notes)
ORGANIZATIONS = [
    ("Acme Corp", "https://acme-corp.example", "Manufacturing", "Long-standing account. Two plants."),
    ("Northwind Traders", "https://northwind.example", "Retail", "Runs eleven stores in the region."),
    ("Bluebird Logistics", "https://bluebird.example", "Logistics", "Fleet of about 120 vans."),
    ("Harbor Health", "https://harbor-health.example", "Healthcare", "Two clinics and a day surgery."),
    ("Summit Software", "https://summit.example", "Software", "Mid-size, growing fast."),
    ("Juniper Foods", "https://juniper.example", "Food and drink", "Catering and a pop-up café."),
    ("Lumen Architects", "https://lumen.example", "Architecture", "Small practice, five designers."),
    ("Kestrel Energy", "https://kestrel.example", "Energy", "Solar and grid projects."),
]

# (name, email, phone, job title, organization index or None, status)
CONTACTS = [
    ("Jane Smith", "jane.smith@acme-corp.example", "555-0101", "Operations Director", 0, "lead"),
    ("Raj Patel", "raj.patel@northwind.example", "555-0102", "Head of Buying", 1, "lead"),
    ("Lena Fischer", "lena@bluebird.example", "555-0103", "COO", 2, "qualified"),
    ("Marcus Chen", "marcus.chen@harbor-health.example", "555-0104", "Procurement Lead", 3, "qualified"),
    ("Priya Nair", "priya@summit.example", "555-0105", "CTO", 4, "lead"),
    ("Tom Okafor", "tom.okafor@juniper.example", "555-0106", "Owner", 5, "customer"),
    ("Sofia Alvarez", "sofia@lumen.example", "555-0107", "Principal Architect", 6, "lead"),
    ("Daniel Kim", "daniel.kim@kestrel.example", "555-0108", "Energy Manager", 7, "qualified"),
    ("Hannah Brooks", "hannah@acme-corp.example", "555-0109", "Purchasing Manager", 0, "lead"),
    ("Omar Haddad", "omar@northwind.example", "555-0110", "Store Operations", 1, "lead"),
    ("Grace Liu", "grace.liu@bluebird.example", "555-0111", "Fleet Manager", 2, "qualified"),
    ("Ethan Brown", "ethan@harbor-health.example", "555-0112", "Facilities Director", 3, "lead"),
    ("Maya Singh", "maya@summit.example", "555-0113", "VP Engineering", 4, "customer"),
    ("Lucas Moreau", "lucas@juniper.example", "555-0114", "Sales Manager", 5, "lead"),
    ("Chloe Dubois", "chloe@lumen.example", "555-0115", "Office Manager", 6, "qualified"),
    ("Ben Carter", "ben.carter@kestrel.example", "555-0116", "Finance Director", 7, "customer"),
    ("Amara Johnson", "amara@summit.example", "555-0117", "Product Lead", 4, "lead"),
    ("Noah Wright", "noah@bluebird.example", "555-0118", "Dispatch Supervisor", 2, "lead"),
    ("Isabel Ruiz", "isabel@northwind.example", "555-0119", "Merchandising Director", 1, "customer"),
    ("Felix Wagner", "felix.wagner@example.com", "555-0120", "Founder", None, "lead"),
]

# (name, organization index, main contact index, value, stage path, close offset, created offset)
# The stage path starts where the deal was created. Its last stage is the deal's current stage.
# Offsets are in days from today: negative is the past.
DEALS = [
    # Won (10): their main contacts become customers (R5).
    ("Acme line upgrade", 0, 0, 48000, ["new", "qualified", "proposal", "negotiation", "won"], -12, -60),
    ("Northwind store fit-out", 1, 1, 27500, ["new", "proposal", "won"], -35, -70),
    ("Bluebird fleet software", 2, 2, 115000, ["new", "qualified", "proposal", "negotiation", "won"], -80, -140),
    ("Juniper catering contract", 5, 5, 19200, ["new", "qualified", "won"], -150, -170),
    ("Summit support renewal", 4, 12, 36000, ["new", "proposal", "negotiation", "won"], -210, -240),
    ("Kestrel metering pilot", 7, 15, 64000, ["new", "qualified", "negotiation", "won"], -255, -290),
    ("Ruiz shop refresh", 1, 19, 9800, ["new", "won"], -298, -305),
    ("Harbor clinic network", 3, 3, 58000, ["new", "qualified", "proposal", "won"], -45, -110),
    ("Juniper pop-up cafe", 5, 13, 12400, ["new", "proposal", "won"], -190, -215),
    ("Lumen office refit", 6, 14, 31000, ["new", "qualified", "proposal", "won"], -95, -125),
    # Lost (3)
    ("Kestrel solar survey", 7, 7, 22000, ["new", "qualified", "lost"], -60, -100),
    ("Summit analytics add-on", 4, 16, 16500, ["new", "proposal", "lost"], -120, -150),
    ("Bluebird depot signage", 2, 17, 7800, ["new", "lost"], -25, -30),
    # Open, New (3). The first open deal at each stage is late where noted.
    ("Northwind winter range", 1, 9, 8400, ["new"], 40, -6),
    ("Lumen studio redesign", 6, 6, 42000, ["new"], 70, -10),
    ("Summit onboarding pilot", 4, 4, 15000, ["new"], -4, -20),  # late
    # Open, Qualified (3)
    ("Acme second plant", 0, 8, 73000, ["new", "qualified"], 55, -30),
    ("Harbor billing module", 3, 11, 29500, ["new", "qualified"], -9, -45),  # late
    ("Kestrel grid sensors", 7, 7, 36000, ["new", "qualified"], 25, -15),
    # Open, Proposal (3)
    ("Bluebird route planning", 2, 10, 44000, ["new", "qualified", "proposal"], 18, -40),
    ("Juniper wholesale order", 5, 5, 21000, ["new", "proposal"], 33, -28),
    ("Summit team licences", 4, 12, 27000, ["new", "proposal"], -14, -33),  # late
    # Open, Negotiation (3)
    ("Acme spare parts", 0, 0, 38500, ["new", "qualified", "proposal", "negotiation"], 12, -58),
    ("Harbor patient app", 3, 3, 61000, ["new", "qualified", "proposal", "negotiation"], 80, -70),
    ("Northwind loyalty platform", 1, 1, 52000, ["new", "proposal", "negotiation"], 5, -50),
]

# (parent, name, kind, description, days ago, follow-up offset in days or None, done). Names keep these readable.
# Follow-ups due in the next 7 days: 4. Overdue: 2. Done: 4.
ACTIVITIES = [
    ("contact", "Jane Smith", "call", "Walked the Acme plant with Jane. Two lines need new drives.", 12, None, False),
    (
        "deal",
        "Acme line upgrade",
        "note",
        "Sign-off on the line upgrade. Procurement wants the revised schedule.",
        14,
        None,
        False,
    ),
    ("contact", "Raj Patel", "email", "Sent Raj the store fit-out drawings and the revised quote.", 9, 3, False),
    (
        "deal",
        "Bluebird fleet software",
        "call",
        "Fleet software kickoff with Lena. Agreed a six-week pilot.",
        75,
        None,
        False,
    ),
    (
        "contact",
        "Lena Fischer",
        "email",
        "Thanked Lena for the signed order and shared the onboarding plan.",
        70,
        None,
        False,
    ),
    (
        "deal",
        "Kestrel solar survey",
        "note",
        "Solar survey report sent. They decided to hold for budget.",
        55,
        None,
        False,
    ),
    (
        "deal",
        "Lumen office refit",
        "call",
        "Lumen confirmed the refit. Chloe asked for the schedule in writing.",
        88,
        None,
        False,
    ),
    ("contact", "Marcus Chen", "call", "Marcus wants a proof of concept before the billing module.", 3, 4, False),
    (
        "deal",
        "Harbor billing module",
        "note",
        "Billing module scope agreed in principle. Waiting on their CFO.",
        26,
        None,
        False,
    ),
    ("contact", "Priya Nair", "email", "Priya asked for a pricing sheet for the pilot.", 6, -2, False),
    ("deal", "Summit support renewal", "call", "Renewal call with Maya. She wants a two-year term.", 30, None, False),
    ("contact", "Tom Okafor", "note", "Tom mentioned a second catering site opening next spring.", 20, 14, False),
    ("deal", "Juniper wholesale order", "email", "Asked Tom for a decision date on the wholesale order.", 4, -5, False),
    ("contact", "Sofia Alvarez", "call", "Sofia wants a studio tour before she commits.", 2, 2, False),
    (
        "deal",
        "Bluebird route planning",
        "note",
        "Route planning demo was well received. Lena will bring in her ops team.",
        8,
        6,
        False,
    ),
    ("contact", "Hannah Brooks", "email", "Hannah confirmed the spare parts list is with finance.", 1, None, False),
    ("deal", "Harbor patient app", "call", "Harbor patient app: security review next week.", 10, None, False),
    ("contact", "Omar Haddad", "note", "Omar will check the winter range with the store managers.", 5, None, False),
    ("contact", "Grace Liu", "call", "Grace asked about telematics. Follow up after the depot visit.", 17, 20, False),
    ("deal", "Juniper catering contract", "note", "Catering contract renewed for another year.", 140, None, False),
    (
        "deal",
        "Kestrel metering pilot",
        "call",
        "Kestrel finance asked for a three-year view of the metering pilot.",
        240,
        None,
        False,
    ),
    ("deal", "Juniper pop-up cafe", "email", "Pop-up cafe menu agreed with the Juniper team.", 200, None, False),
    (
        "deal",
        "Kestrel metering pilot",
        "note",
        "Quarterly check-in with Ben. Pilot results look good.",
        180,
        None,
        False,
    ),
    (
        "contact",
        "Maya Singh",
        "call",
        "Maya: support renewal signed. Thanks for the quick turnaround.",
        215,
        None,
        False,
    ),
    ("contact", "Ben Carter", "email", "Ben asked for the metering pilot invoice schedule.", 60, -6, True),
    ("contact", "Daniel Kim", "call", "Daniel wants to revisit the grid sensors in the new year.", 44, 14, False),
    ("contact", "Lucas Moreau", "note", "Lucas asked about the tasting event. Send the cafe brochure.", 42, -3, True),
    ("contact", "Noah Wright", "email", "Noah sent the depot signage survey results.", 33, -14, True),
    ("contact", "Amara Johnson", "call", "Amara asked for a product walkthrough next month.", 25, 30, False),
    ("deal", "Summit team licences", "note", "Team licence count confirmed at 40 seats.", 16, -20, True),
    (
        "deal",
        "Northwind loyalty platform",
        "email",
        "Negotiation paused until the autumn budget is set.",
        11,
        None,
        False,
    ),
    ("contact", "Isabel Ruiz", "call", "Isabel shared the store refresh photos for the case study.", 290, None, False),
    ("contact", "Amara Johnson", "email", "Amara's team is reviewing the analytics add-on.", 100, None, False),
    ("contact", "Ethan Brown", "note", "Ethan asked for a patient app demo for the clinic managers.", 9, 12, False),
    ("deal", "Northwind store fit-out", "email", "Store fit-out handover photos sent to Raj.", 20, None, False),
]


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute))


def _sample_status(index: int, status: str, won_contacts: set[int]) -> str:
    """R5 holds in the data: a won deal's main contact is a customer."""
    return "customer" if index in won_contacts else status


def fill(conn: Connection, today: date, now: datetime) -> dict:
    """Insert the sample data. The caller decides whether the tables are empty."""
    org_ids = []
    for name, website, industry, notes in ORGANIZATIONS:
        org_ids.append(
            conn.execute(
                insert(organizations)
                .values(
                    name=name,
                    website=website,
                    industry=industry,
                    notes=notes,
                    created_at=_at(today - timedelta(days=400), 9),
                )
                .returning(organizations.c.id)
            ).scalar_one()
        )
    won_contacts = {deal[2] for deal in DEALS if deal[4][-1] == "won"}
    contact_ids = []
    for index, (name, email, phone, title, org, status) in enumerate(CONTACTS):
        contact_ids.append(
            conn.execute(
                insert(contacts)
                .values(
                    name=name,
                    email=email,
                    phone=phone,
                    job_title=title,
                    organization_id=None if org is None else org_ids[org],
                    status=_sample_status(index, status, won_contacts),
                    created_at=_at(today - timedelta(days=300 - index), 10),
                )
                .returning(contacts.c.id)
            ).scalar_one()
        )

    positions: dict[str, int] = {}
    deal_ids = []
    for name, org, contact, value, path, close_offset, created_offset in DEALS:
        stage = path[-1]
        close = today + timedelta(days=close_offset)
        created = today + timedelta(days=created_offset)
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        deal_id = conn.execute(
            insert(deals)
            .values(
                name=name,
                organization_id=org_ids[org],
                main_contact_id=contact_ids[contact],
                stage=stage,
                value=value,
                probability=usual_probability(stage),
                close_date=close,
                position=position,
                created_at=_at(created, 9),
                updated_at=_at(min(close, today), 9),
            )
            .returning(deals.c.id)
        ).scalar_one()
        deal_ids.append(deal_id)
        # Stage change entries, one for each move, spread from creation to the close or today.
        end = min(close, today)
        steps = len(path) - 1
        for step in range(1, len(path)):
            span = (end - created).days
            when = created + timedelta(days=round(span * step / steps)) if steps else created
            occurred = _at(when, 14, step)
            if occurred > now:
                # A move made today would otherwise be dated after the reset, before the clock reaches 14:00.
                occurred = now - timedelta(minutes=steps - step + 1)
            conn.execute(
                insert(activities).values(
                    kind=STAGE_CHANGE,
                    deal_id=deal_id,
                    contact_id=None,
                    description=stage_change_text(path[step - 1], path[step]),
                    occurred_at=occurred,
                    follow_up_date=None,
                    done=False,
                    created_at=occurred,
                )
            )

    contact_by_name = {name: contact_ids[i] for i, (name, *_rest) in enumerate(CONTACTS)}
    deal_by_name = {name: deal_ids[i] for i, (name, *_rest) in enumerate(DEALS)}
    for index, (parent, name, kind, description, days_ago, follow_offset, done) in enumerate(ACTIVITIES):
        occurred = _at(today - timedelta(days=days_ago), 9 + index % 8, (index * 7) % 60)
        follow_up = None if follow_offset is None else today + timedelta(days=follow_offset)
        is_deal = parent == "deal"
        conn.execute(
            insert(activities).values(
                kind=kind,
                contact_id=None if is_deal else contact_by_name[name],
                deal_id=deal_by_name[name] if is_deal else None,
                description=description,
                occurred_at=occurred,
                follow_up_date=follow_up,
                done=done,
                created_at=occurred,
            )
        )
    return {
        "organizations": len(ORGANIZATIONS),
        "contacts": len(CONTACTS),
        "deals": len(DEALS),
        "activities": len(ACTIVITIES),
    }


def reset(engine: Engine | None = None, now: datetime | None = None) -> dict:
    """Empty every table and fill it with the sample data, in one transaction. "Now" is the team's time (spec 2.6)."""
    engine = engine or get_engine()
    now = now or clock.now()
    metadata.create_all(engine)
    with engine.begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))
        return fill(conn, now.date(), now)


SAMPLE_TABLES = (organizations, contacts, deals, activities)


def is_empty(engine: Engine) -> bool:
    """True when none of the record tables has a row. Startup checks this before it loads the sample data."""
    with engine.connect() as conn:
        return all(conn.execute(select(func.count()).select_from(table)).scalar_one() == 0 for table in SAMPLE_TABLES)


def main() -> None:
    engine = get_engine()
    if engine.dialect.name != "sqlite":
        # The sample data replaces every record. It only goes into the SQLite file the tests use, never into the
        # team's Postgres database (spec 2.6).
        print("npm run seed didn't run: DATABASE_URL points at Postgres, so the team's data is left as it is.")
        sys.exit(1)
    counts = reset(engine)
    print("Sample data loaded: " + ", ".join(f"{count} {name}" for name, count in counts.items()) + ".")


if __name__ == "__main__":
    main()
