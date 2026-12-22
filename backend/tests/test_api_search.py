"""GET /api/search (spec 2.10): the top bar's search. Matches are on each record's own name, ignoring case."""

import pytest

from backend.db import get_engine
from backend.tests.factories import make_contact, make_deal, make_organization

pytestmark = pytest.mark.api

EMPTY = {"organizations": [], "contacts": [], "deals": []}


def _search(client, q):
    response = client.get("/api/search", params={"q": q})
    assert response.status_code == 200
    return response.json()


def _names(group):
    return [hit["name"] for hit in group]


def test_a_match_can_be_any_part_of_the_name(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    assert _names(_search(client, "Acme")["organizations"]) == ["Acme Corp"]
    assert _names(_search(client, "corp")["organizations"]) == ["Acme Corp"]
    assert _names(_search(client, "me Co")["organizations"]) == ["Acme Corp"]


def test_a_match_ignores_case(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    assert _names(_search(client, "ACME")["organizations"]) == ["Acme Corp"]
    assert _names(_search(client, "aCmE cOrP")["organizations"]) == ["Acme Corp"]


def test_a_match_ignores_case_for_accented_letters_too(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "ÉCOLE Primaire")
        make_organization(conn, "Ecole Nord")
    assert _names(_search(client, "école")["organizations"]) == ["ÉCOLE Primaire"]


def test_percent_and_underscore_are_plain_characters(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "100% Fresh")
        make_organization(conn, "Acme_Co")
        make_organization(conn, "Plain Name")
    assert _names(_search(client, "%")["organizations"]) == ["100% Fresh"]
    assert _names(_search(client, "_")["organizations"]) == ["Acme_Co"]


def test_a_linked_name_does_not_make_a_match(client, engine):
    with get_engine().begin() as conn:
        acme = make_organization(conn, "Acme Corp")
        jane = make_contact(conn, "Jane Smith", organization_id=acme)
        make_deal(conn, "Renewal", acme, jane)
    result = _search(client, "Acme")
    assert _names(result["organizations"]) == ["Acme Corp"]
    assert result["contacts"] == [] and result["deals"] == []


def test_results_are_grouped_as_organizations_contacts_and_deals(client, engine):
    with get_engine().begin() as conn:
        acme = make_organization(conn, "Acme Corp")
        jane = make_contact(conn, "Acme Jane", organization_id=acme)
        make_deal(conn, "Acme renewal", acme, jane)
    result = _search(client, "acme")
    assert set(result) == {"organizations", "contacts", "deals"}
    assert _names(result["organizations"]) == ["Acme Corp"]
    assert _names(result["contacts"]) == ["Acme Jane"]
    assert _names(result["deals"]) == ["Acme renewal"]


def test_each_hit_has_only_its_id_and_name(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    [hit] = _search(client, "acme")["organizations"]
    assert set(hit) == {"id", "name"}
    assert isinstance(hit["id"], int)


def test_hits_are_sorted_by_name(client, engine):
    with get_engine().begin() as conn:
        make_contact(conn, "Zed Acme")
        make_contact(conn, "amy acme")
        make_contact(conn, "Bob Acme")
    assert _names(_search(client, "acme")["contacts"]) == ["amy acme", "Bob Acme", "Zed Acme"]


def test_a_search_with_nothing_matching_gives_empty_groups(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    assert _search(client, "zzz") == EMPTY


@pytest.mark.parametrize("q", ["", "   ", "\t"])
def test_a_blank_search_finds_nothing(client, engine, q):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    assert _search(client, q) == EMPTY


def test_the_text_is_trimmed_before_matching(client, engine):
    with get_engine().begin() as conn:
        make_organization(conn, "Acme Corp")
    assert _names(_search(client, "  acme  ")["organizations"]) == ["Acme Corp"]


def test_a_search_with_no_query_parameter_finds_nothing(client, engine):
    assert client.get("/api/search").json() == EMPTY
