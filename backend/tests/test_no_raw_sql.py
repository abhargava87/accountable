"""The backend uses SQLAlchemy Core and no raw SQL (TECH_STACK, spec 3.2)."""

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
FORBIDDEN = [
    re.compile(r"\btext\("),
    re.compile(r"exec_driver_sql"),
    re.compile(r"\.execute\(\s*[\"']"),
    # SQL statements written out in strings: upper-case keywords on one line.
    re.compile(r"\b(SELECT [^\n]+ FROM|INSERT INTO|UPDATE \w+ SET|DELETE FROM|PRAGMA|CREATE TABLE|DROP TABLE)\b"),
]


def test_backend_has_no_raw_sql():
    offenders = []
    for path in BACKEND.rglob("*.py"):
        if "tests" in path.relative_to(BACKEND).parts:
            continue
        source = path.read_text(encoding="utf-8")
        for pattern in FORBIDDEN:
            for match in pattern.finditer(source):
                offenders.append(f"{path.relative_to(BACKEND)}: {match.group(0)}")
    assert offenders == []
