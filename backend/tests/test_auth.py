"""Signed out, every API route refuses (R42, R43)."""

import re
import time

import jwt
import pytest
from app import settings
from app.main import create_app
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

ENDED = {"detail": "Your sign-in has ended. Sign in again."}
UNCHECKABLE = {"detail": "Couldn't check your sign-in. Try again shortly."}
UNREACHABLE = "http://127.0.0.1:1"  # nothing listens on port 1
JWKS = "/auth/v1/.well-known/jwks.json"
ANOTHER_KEY = ec.generate_private_key(ec.SECP256R1())


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def start_app() -> TestClient:
    return TestClient(create_app(), base_url="http://localhost")


def test_every_api_route_refuses_without_a_token(client):
    # Read from the app, so a new route can't be missed
    paths = create_app().openapi()["paths"]
    routes = [(method, re.sub(r"\{\w+\}", "1", path)) for path, methods in paths.items() for method in methods]
    assert len(routes) > 15
    del client.headers["Authorization"]

    for method, path in routes:
        response = client.request(method, path)
        assert (response.status_code, response.json()) == (401, ENDED), f"{method} {path}"
        assert response.headers["www-authenticate"] == "Bearer"


def test_a_good_token_is_let_in(client, token):
    assert client.get("/api/organizations", headers=bearer(token())).status_code == 200


@pytest.mark.parametrize(
    "claims",
    [
        {"key": ANOTHER_KEY},
        {"key": ANOTHER_KEY, "key_id": "unknown-key"},
        {"exp": int(time.time()) - 60},
        {"iss": "https://another-project.supabase.co/auth/v1"},
        {"aud": "anon"},
        {"role": "anon"},
        {"is_anonymous": True},
        {"email": None},
        {"email": ""},
        {"exp": None},
        {"sub": None},
    ],
    ids=[
        "a bad signature",
        "an unknown key",
        "expired",
        "another issuer",
        "another audience",
        "not a signed-in role",
        "anonymous",
        "no email",
        "an empty email",
        "never expires",
        "nobody",
    ],
)
def test_a_token_that_cannot_be_trusted_is_refused(client, token, claims):
    response = client.get("/api/organizations", headers=bearer(token(**claims)))
    assert (response.status_code, response.json()) == (401, ENDED)


@pytest.mark.parametrize(
    "headers",
    [
        bearer("sb_publishable_test"),
        {"apikey": "sb_publishable_test"},
        bearer("not-a-token"),
        bearer(jwt.encode({"sub": "x"}, "a shared secret of thirty-two bytes!", algorithm="HS256")),
        {"Authorization": "Basic amFuZTpzZWNyZXQ="},
    ],
    ids=["the publishable key", "the publishable key as apikey", "nonsense", "a shared secret", "a password"],
)
def test_anything_but_a_persons_token_is_refused(client, headers):
    del client.headers["Authorization"]
    assert client.get("/api/organizations", headers=headers).status_code == 401


def test_the_keys_are_kept_rather_than_fetched_for_every_request(client, supabase):
    assert client.get("/api/organizations").status_code == 200
    del supabase.replies[JWKS]
    assert client.get("/api/organizations").status_code == 200


@pytest.mark.parametrize(
    "reply",
    [None, "<html>Not here</html>", {"keys": []}],
    ids=["an error", "not JSON", "no keys, as with a shared secret"],
)
def test_when_the_keys_cannot_be_had_it_says_so(client, supabase, reply):
    supabase.replies[JWKS] = reply
    response = client.get("/api/organizations")
    assert (response.status_code, response.json()) == (503, UNCHECKABLE)


def test_the_app_starts_when_supabase_cannot_be_reached_and_refuses_until_it_can(token, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", UNREACHABLE)
    with start_app() as client:
        response = client.get("/api/organizations", headers=bearer(token(iss=f"{UNREACHABLE}/auth/v1")))
        assert (response.status_code, response.json()) == (503, UNCHECKABLE)


def test_the_app_stops_when_anyone_can_sign_up(supabase):
    supabase.replies["/auth/v1/settings"] = {"disable_signup": False}
    with pytest.raises(RuntimeError, match="Anyone can sign up"), start_app():
        pass


@pytest.mark.parametrize("reply", [None, "<html>Not here</html>", [], {}], ids=["error", "not JSON", "list", "silent"])
def test_the_app_starts_when_supabase_does_not_say_whether_sign_ups_are_off(supabase, reply):
    supabase.replies["/auth/v1/settings"] = reply
    with start_app() as client:
        assert client.get("/api/organizations").status_code == 401


@pytest.mark.parametrize("name", ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"])
def test_the_app_names_a_missing_setting_and_stops(monkeypatch, name):
    monkeypatch.delenv(name)
    with pytest.raises(settings.MissingSetting, match=name):
        create_app()


def test_a_setting_is_read_from_env_file_and_the_environment_wins(monkeypatch):
    settings.ENV_FILE.write_text("SUPABASE_URL=https://from-the-file.example\nDATABASE_URL=pa$$word\n")
    assert settings.required("DATABASE_URL")[0].startswith("sqlite:///")

    monkeypatch.delenv("DATABASE_URL")
    monkeypatch.delenv("SUPABASE_URL")
    assert settings.required("DATABASE_URL", "SUPABASE_URL") == ["pa$$word", "https://from-the-file.example"]
