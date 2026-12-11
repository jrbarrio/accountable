"""FastAPI serves the built frontend beside the API, and nothing else from the repo (R49)."""

import pytest
from app.main import create_app
from fastapi.testclient import TestClient

PAGE = "<!doctype html><title>Accountable</title>"
SECRET = "not for the web"
# As a browser asks when someone opens an address
NAVIGATING = {"Accept": "text/html,application/xhtml+xml,*/*;q=0.8"}


@pytest.fixture
def folder(tmp_path):
    """A built app, with files beside it that aren't part of it."""
    built = tmp_path / "dist"  # conftest points FRONTEND_DIST here
    (built / "assets").mkdir(parents=True)
    (built / "index.html").write_text(PAGE)
    (built / "assets" / "index-abc123.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text(SECRET)
    return built


def open_app() -> TestClient:
    return TestClient(create_app(), base_url="http://localhost", headers=NAVIGATING)


@pytest.fixture
def browser(folder):
    with open_app() as client:
        yield client


@pytest.mark.parametrize(
    "address", ["/", "/contacts", "/contacts/1", "/deals/999999", "/pipeline?q=x", "/no/such/page", "/docs"]
)
def test_every_page_address_gets_the_app_signed_out(browser, address):
    response = browser.get(address)
    assert (response.status_code, response.text) == (200, PAGE)


def test_a_health_check_finds_the_app(browser):
    assert browser.get("/", headers={"Accept": "*/*"}).status_code == 200


def test_its_built_files_are_served(browser):
    response = browser.get("/assets/index-abc123.js", headers={"Accept": "*/*"})
    assert (response.status_code, response.text) == (200, "console.log('app')")
    assert "javascript" in response.headers["content-type"]


def test_a_built_file_that_is_missing_is_not_answered_with_the_page(browser):
    assert browser.get("/assets/index-old.js", headers={"Accept": "*/*"}).status_code == 404


@pytest.mark.parametrize("address", ["/api/nothing", "/api/", "/api/organizations/1/nothing"])
@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
def test_an_address_under_api_that_leads_nowhere_is_not_found(browser, method, address):
    response = browser.request(method, address)
    assert (response.status_code, response.json()) == (404, {"detail": "Not found."})


@pytest.mark.parametrize(
    "address",
    [
        "/secret.txt",
        "/%2e%2e/secret.txt",
        "/..%2Fsecret.txt",
        "/assets/..%2F..%2Fsecret.txt",
        "/%2e%2e%2faccountable.db",
        "/%2Fetc%2Fpasswd",
        "/%00",
        "/" + "a" * 300,
    ],
)
def test_nothing_else_is_handed_out(browser, address):
    response = browser.get(address)
    assert response.status_code in (200, 404)
    assert response.status_code == 404 or response.text == PAGE
    assert SECRET not in response.text


def test_without_a_built_app_only_the_api_is_served():
    with open_app() as client:
        assert client.get("/").status_code == 404
        assert client.get("/api/organizations").status_code == 401
