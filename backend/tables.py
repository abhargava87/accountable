"""SQLAlchemy Core table definitions (spec 3.2). Deletes are done in rules.py, not by database foreign-key actions.

The tables don't name a schema. On Postgres the engine puts them in the `accountable` schema (db.py).
`created_by` and `updated_by` hold a Supabase user id; `people` gives that id its display name (spec 2.9).
"""

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
)

metadata = MetaData()

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_at", DateTime, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column("organization_id", Integer, ForeignKey("organizations.id")),
    Column("status", String, nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_at", DateTime, nullable=False),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id")),
    Column("main_contact_id", Integer, ForeignKey("contacts.id")),
    Column("stage", String, nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Integer, nullable=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_at", DateTime, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("kind", String, nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id")),
    Column("deal_id", Integer, ForeignKey("deals.id")),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("created_by", String),
    Column("updated_by", String),
    Column("created_at", DateTime, nullable=False),
    # Exactly one parent: a contact or a deal.
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="one_parent"),
    # Stage change entries belong to a deal and never carry a follow-up.
    CheckConstraint(
        "kind != 'stage_change' OR (deal_id IS NOT NULL AND follow_up_date IS NULL)",
        name="stage_change_shape",
    ),
)

# One row per Supabase user who has signed in. The name is refreshed on each signed-in request (spec 2.9).
people = Table(
    "people",
    metadata,
    Column("id", String, primary_key=True),
    Column("display_name", String, nullable=False),
    Column("updated_at", DateTime, nullable=False),
)
