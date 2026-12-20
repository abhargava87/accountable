"""Request models and their validation (spec 2.7). The browser checks first; these give the same messages.

Create models run their checks on every field, including missing ones. Update models only check
the fields that were sent (routers read them with model_dump(exclude_unset=True)).
"""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Any, LiteralString

from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, BeforeValidator, ConfigDict, ValidationInfo, field_validator
from pydantic_core import PydanticCustomError

from backend.rules import ACTIVITY_KINDS, CONTACT_STATUSES, STAGE_BY_KEY

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def _is_blank(value: Any) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


def _whole_number(value: Any) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    if isinstance(value, float):
        return int(value) if value.is_integer() else None
    if isinstance(value, str):
        text = value.strip().replace(",", "").replace("$", "").replace("%", "")
        if re.fullmatch(r"\d+", text):
            return int(text)
    return None


def _required_text(message: LiteralString):
    def check(value: Any) -> str | None:
        if _is_blank(value):
            raise PydanticCustomError("missing", message)
        return str(value).strip()

    return Annotated[str | None, BeforeValidator(check)]


def _optional_text(value: Any) -> str | None:
    return None if _is_blank(value) else str(value).strip()


def _email(value: Any) -> str | None:
    if _is_blank(value):
        return None
    text = str(value).strip()
    if not EMAIL_PATTERN.match(text):
        raise PydanticCustomError("email", "Enter a valid email address.")
    return text


def _dollars(message: LiteralString, blank_is_zero: bool = False):
    def check(value: Any) -> int | None:
        if blank_is_zero and (value is None or value == ""):
            return 0
        parsed = None if value is None or value == "" else _whole_number(value)
        if parsed is None or parsed < 0:
            raise PydanticCustomError("dollars", message)
        return parsed

    return Annotated[int | None, BeforeValidator(check)]


def _percent(message: LiteralString, required: bool):
    def check(value: Any) -> int | None:
        if value is None or value == "":
            if required:
                raise PydanticCustomError("percent", message)
            return None
        parsed = _whole_number(value)
        if parsed is None or not 0 <= parsed <= 100:
            raise PydanticCustomError("percent", message)
        return parsed

    return Annotated[int | None, BeforeValidator(check)]


def _date(message: LiteralString, required: bool):
    def check(value: Any) -> date | None:
        if value is None or value == "":
            if required:
                raise PydanticCustomError("date", message)
            return None
        if isinstance(value, datetime):
            return value.date()
        if isinstance(value, date):
            return value
        try:
            return date.fromisoformat(str(value).strip())
        except ValueError:
            raise PydanticCustomError("date", "Enter a valid date.") from None

    return Annotated[date | None, BeforeValidator(check)]


def _datetime(required: bool):
    def check(value: Any) -> datetime | None:
        if value is None or value == "":
            if required:
                raise PydanticCustomError("datetime", "Enter a valid date and time.")
            return None
        if isinstance(value, datetime):
            parsed = value
        else:
            try:
                parsed = datetime.fromisoformat(str(value).strip())
            except ValueError:
                raise PydanticCustomError("datetime", "Enter a valid date and time.") from None
        if parsed.tzinfo is not None:  # the browser sends local time; keep it as local, without a zone
            parsed = parsed.astimezone().replace(tzinfo=None)
        return parsed

    return Annotated[datetime | None, BeforeValidator(check)]


def _ref(message: LiteralString, required: bool):
    def check(value: Any) -> int | None:
        if value is None or value == "":
            if required:
                raise PydanticCustomError("missing", message)
            return None
        parsed = _whole_number(value)
        if parsed is None:
            raise PydanticCustomError("missing", message)
        return parsed

    return Annotated[int | None, BeforeValidator(check)]


def _choice(options: tuple[str, ...], message: LiteralString):
    def check(value: Any) -> str | None:
        if value not in options:
            raise PydanticCustomError("choice", message)
        return value

    return Annotated[str | None, BeforeValidator(check)]


def _position(value: Any) -> int | None:
    if value is None:
        return None
    parsed = _whole_number(value)
    if parsed is None or parsed < 0:
        raise PydanticCustomError("position", "Enter a position of 0 or more.")
    return parsed


NameField = _required_text("Enter a name.")
DescriptionField = _required_text("Enter a description.")
EmailField = Annotated[str | None, BeforeValidator(_email)]
OptionalText = Annotated[str | None, BeforeValidator(_optional_text)]
DollarsField = _dollars("Enter a whole dollar amount, zero or more.")
# A new deal with no value is worth $0 (spec 2.1): adding a record needs only a name and its links.
DollarsOrZeroField = _dollars("Enter a whole dollar amount, zero or more.", blank_is_zero=True)
OptionalPercent = _percent("Enter a whole number from 0 to 100.", required=False)
RequiredPercent = _percent("Enter a whole number from 0 to 100.", required=True)
OptionalDate = _date("Enter a valid date.", required=False)
RequiredDate = _date("Enter a valid date.", required=True)
CloseDateRequired = _date("Enter a close date.", required=True)
OptionalDateTime = _datetime(required=False)
RequiredDateTime = _datetime(required=True)
OptionalRef = _ref("Choose an organization.", required=False)
RequiredOrganization = _ref("Choose an organization.", required=True)
RequiredContact = _ref("Choose a main contact.", required=True)
OptionalContact = _ref("Choose a contact.", required=False)
OptionalDeal = _ref("Choose a deal.", required=False)
StageField = _choice(tuple(STAGE_BY_KEY), "Choose a stage.")
StatusField = _choice(CONTACT_STATUSES, "Choose a status.")
KindField = _choice(ACTIVITY_KINDS, "Choose a type.")
PositionField = Annotated[int | None, BeforeValidator(_position)]


class OrganizationIn(BaseModel):
    model_config = ConfigDict(validate_default=True)

    name: NameField = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationPatch(BaseModel):
    name: NameField = None
    website: OptionalText = None
    industry: OptionalText = None
    notes: OptionalText = None


class ContactIn(BaseModel):
    model_config = ConfigDict(validate_default=True)

    name: NameField = None
    email: EmailField = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: OptionalRef = None
    status: StatusField = "lead"


class ContactPatch(BaseModel):
    name: NameField = None
    email: EmailField = None
    phone: OptionalText = None
    job_title: OptionalText = None
    organization_id: OptionalRef = None
    status: StatusField = None


class DealIn(BaseModel):
    model_config = ConfigDict(validate_default=True)

    name: NameField = None
    organization_id: RequiredOrganization = None
    main_contact_id: RequiredContact = None
    stage: StageField = "new"
    value: DollarsOrZeroField = None
    probability: OptionalPercent = None
    # An open deal left without a close date closes 30 days out (rules.create_deal).
    close_date: OptionalDate = None


class DealPatch(BaseModel):
    name: NameField = None
    organization_id: RequiredOrganization = None
    main_contact_id: RequiredContact = None
    stage: StageField = None
    # A blank value is $0 on an edit too, as on a new deal (spec 2.1).
    value: DollarsOrZeroField = None
    probability: RequiredPercent = None
    close_date: CloseDateRequired = None


class MoveIn(BaseModel):
    model_config = ConfigDict(validate_default=True)

    stage: StageField = None
    position: PositionField = None


class ActivityIn(BaseModel):
    model_config = ConfigDict(validate_default=True)

    kind: KindField = None
    contact_id: OptionalContact = None
    deal_id: OptionalDeal = None
    description: DescriptionField = None
    occurred_at: OptionalDateTime = None
    follow_up_date: OptionalDate = None

    @field_validator("deal_id")
    @classmethod
    def one_parent(cls, value: int | None, info: ValidationInfo) -> int | None:
        contact_id = info.data.get("contact_id")
        if contact_id is None and value is None:
            raise PydanticCustomError("parent", "Choose a contact or a deal.")
        if contact_id is not None and value is not None:
            raise PydanticCustomError("parent", "Choose a contact or a deal, not both.")
        return value


class ActivityPatch(BaseModel):
    kind: KindField = None
    description: DescriptionField = None
    occurred_at: RequiredDateTime = None
    follow_up_date: OptionalDate = None
    # The default is never written: the router only saves the fields that were sent, so leaving this out changes nothing.
    done: bool = False


def field_error(field: str, message: str) -> RequestValidationError:
    """A 422 for a reference that doesn't exist, in the same shape FastAPI uses for its own checks."""
    return RequestValidationError([{"type": "missing", "loc": ("body", field), "msg": message, "input": None}])
