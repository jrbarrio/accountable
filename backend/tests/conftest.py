import json
import os
import threading
import time
from datetime import UTC, date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import jwt
import pytest
from app import seed, settings
from app.copilot import changes as copilot_changes
from app.crm import rules
from app.db import Database
from app.main import create_app
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm

# Fixed, so late deals, follow-ups and months don't depend on when the tests run.
TODAY = date(2026, 12, 8)
NOW = datetime(2026, 12, 8, 12, 0, tzinfo=UTC)

PERSON = "jane.okafor@acme.example"
PUBLISHABLE_KEY = "sb_publishable_test"
MODEL_KEY = "sk-or-test-key-1234"
KEY_ID = "test-key"
SIGNING_KEY = ec.generate_private_key(ec.SECP256R1())
PUBLISHED_KEY = ECAlgorithm.to_jwk(SIGNING_KEY.public_key(), as_dict=True) | {"kid": KEY_ID, "alg": "ES256"}


class StandIn(ThreadingHTTPServer):
    """Plays Supabase Auth: answers each path in `replies` with its JSON, and 404 to any other."""

    replies: dict[str, object]

    def __init__(self):
        class Handler(BaseHTTPRequestHandler):
            def do_GET(handler):
                reply = self.replies.get(handler.path)
                body = reply.encode() if isinstance(reply, str) else json.dumps(reply).encode()
                handler.send_response(404 if reply is None else 200)
                handler.send_header("Content-Length", str(len(body)))
                handler.end_headers()
                handler.wfile.write(body)

            def log_message(handler, format, *args):
                pass

        super().__init__(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server_address[1]}"


@pytest.fixture(scope="session")
def stand_in():
    server = StandIn()
    threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


class ModelStandIn(ThreadingHTTPServer):
    """Plays OpenRouter: answers each call to /chat/completions with the next scripted reply.

    A reply is a message (`{"content": …}` or `{"tool_calls": […]}`), a `(status, body)` pair, or a function
    that is given what the app sent and gives one of those. `requests` holds what the app sent.
    """

    script: list
    requests: list[dict]

    def __init__(self):
        class Handler(BaseHTTPRequestHandler):
            def do_POST(handler):
                size = int(handler.headers["Content-Length"])
                sent = {"path": handler.path, "authorization": handler.headers.get("Authorization")}
                sent["body"] = json.loads(handler.rfile.read(size))
                self.requests.append(sent)
                reply = self.script.pop(0) if self.script else (500, {"error": "The script ran out."})
                if callable(reply):
                    reply = reply(sent["body"])
                status, body = reply if isinstance(reply, tuple) else (200, {"choices": [{"message": reply}]})
                data = json.dumps(body).encode()
                handler.send_response(status)
                handler.send_header("Content-Length", str(len(data)))
                handler.end_headers()
                handler.wfile.write(data)

            def log_message(handler, format, *args):
                pass

        super().__init__(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server_address[1]}/api/v1"


@pytest.fixture(scope="session")
def model_server():
    server = ModelStandIn()
    threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01}, daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


@pytest.fixture
def model(model_server):
    """The stand-in model, with an empty script and nothing yet asked of it."""
    model_server.script = []
    model_server.requests = []
    return model_server


@pytest.fixture
def supabase(stand_in):
    """The stand-in, set up as a Supabase project should be."""
    stand_in.replies = {
        "/auth/v1/.well-known/jwks.json": {"keys": [PUBLISHED_KEY]},
        "/auth/v1/settings": {"disable_signup": True},
    }
    return stand_in


@pytest.fixture(autouse=True)
def isolate(tmp_path, monkeypatch, supabase, model):
    # Never the real database, project or .env, whatever a test forgets.
    monkeypatch.setattr(settings, "ENV_FILE", tmp_path / ".env")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'accountable.db'}")
    monkeypatch.setenv("SUPABASE_URL", supabase.url)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)
    monkeypatch.setenv("FRONTEND_DIST", str(tmp_path / "dist"))
    monkeypatch.setenv("NO_PROXY", "127.0.0.1")
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
    monkeypatch.setattr(rules, "now", lambda: NOW)
    monkeypatch.setattr(copilot_changes, "now", lambda: NOW)
    # The Copilot's key and model are the stand-in's, whatever the computer has set
    monkeypatch.setenv("OPENROUTER_API_KEY", MODEL_KEY)
    monkeypatch.setenv("OPENROUTER_BASE_URL", model.url)
    monkeypatch.delenv("COPILOT_MODEL", raising=False)


@pytest.fixture
def token(supabase):
    """Makes an access token as Supabase would. A claim set to None is left out."""

    def make(email: str | None = PERSON, *, key=SIGNING_KEY, key_id=KEY_ID, **claims) -> str:
        payload = {
            "iss": f"{supabase.url}/auth/v1",
            "aud": "authenticated",
            "role": "authenticated",
            "sub": "0b6f6e0a-5d4c-4f0e-9a39-2f0d1c7b9a10",
            "email": email,
            "is_anonymous": False,
            "exp": int(time.time()) + 3600,
        } | claims
        payload = {name: value for name, value in payload.items() if value is not None}
        return jwt.encode(payload, key, algorithm="ES256", headers={"kid": key_id})

    return make


@pytest.fixture
def client(token):
    """The API over a database with tables and no records, as a signed-in person."""
    database = Database(os.environ["DATABASE_URL"])
    with database.write() as connection:
        seed.migrate(connection)
    database.close()
    headers = {"Authorization": f"Bearer {token()}"}
    with TestClient(create_app(), base_url="http://localhost", headers=headers) as client:
        yield client


@pytest.fixture
def sign_in_as(client, token):
    """From here on, the client's requests come from this person."""

    def sign_in(email: str) -> None:
        client.headers["Authorization"] = f"Bearer {token(email)}"

    return sign_in


class Records:
    """Adds records through the API, with sensible values for what a test doesn't care about."""

    def __init__(self, client):
        self.client = client

    def _add(self, path, body):
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Northwind Logistics", **fields):
        return self._add("/api/organizations", {"name": name, **fields})

    def contact(self, organization, name="Jane Okafor", status="lead", **fields):
        return self._add(
            "/api/contacts",
            {"organization_id": organization["id"], "name": name, "status": status, **fields},
        )

    def deal(self, contact, name="Website rebuild", stage="new", **fields):
        body = {
            "name": name,
            "organization_id": contact["organization_id"],
            "contact_id": contact["id"],
            "stage": stage,
            "value": 10_000,
            "probability": rules.USUAL_PROBABILITY[stage],
            "close_date": "2027-01-15" if rules.is_open(stage) else "2026-12-01",
        }
        return self._add("/api/deals", body | fields)

    def activity(self, contact=None, deal=None, description="Talked it over", **fields):
        body = {
            "type": "call",
            "description": description,
            "happened_at": "2026-12-07T10:00:00Z",
        }
        if contact:
            body["contact_id"] = contact["id"]
        if deal:
            body["deal_id"] = deal["id"]
        return self._add("/api/activities", body | fields)

    def get(self, kind, record):
        return self.client.get(f"/api/{kind}/{record['id']}").json()

    def move(self, deal, stage, position=0):
        return self.client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "position": position})

    def edit_deal(self, deal, **changes):
        """The edit form: the deal's own values with some changed."""
        current = self.get("deals", deal)
        kept = ("name", "organization_id", "contact_id", "stage", "value")
        body = {key: current[key] for key in kept} | changes
        return self.client.put(f"/api/deals/{deal['id']}", json=body)


@pytest.fixture
def records(client):
    return Records(client)
