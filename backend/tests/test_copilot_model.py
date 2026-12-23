"""What the Copilot says when the model, or its key, or a limit, lets it down (R57)."""

import logging
from contextlib import contextmanager

import pytest
from app.copilot import model as sentences
from app.main import create_app
from conftest import MODEL_KEY
from copilot_kit import chat, error, error_event, kinds, says
from fastapi.testclient import TestClient


@pytest.fixture
def restarted(client):
    """The app started again, so that it reads the settings a test has changed."""

    @contextmanager
    def start():
        with TestClient(create_app(), base_url="http://localhost", headers=client.headers) as started:
            yield started

    return start


def test_a_question_is_sent_to_the_model_with_the_key_and_the_setting(client, model):
    model.script = [says("Hello.")]

    chat(client, "Hi")

    [sent] = model.requests
    assert sent["path"] == "/api/v1/chat/completions"
    assert sent["authorization"] == f"Bearer {MODEL_KEY}"
    assert sent["body"]["model"] == "openrouter/free"
    assert {tool["function"]["name"] for tool in sent["body"]["tools"]} >= {"search", "propose_move_deal"}


def test_the_model_is_a_setting(model, monkeypatch, restarted):
    monkeypatch.setenv("COPILOT_MODEL", "anthropic/claude-test")
    model.script = [says("Hello.")]
    with restarted() as other:
        chat(other, "Hi")

    assert model.requests[0]["body"]["model"] == "anthropic/claude-test"


def test_with_no_key_the_app_runs_and_the_copilot_says_it_isnt_set_up(model, monkeypatch, restarted):
    monkeypatch.delenv("OPENROUTER_API_KEY")
    with restarted() as other:
        events = chat(other, "Hi")

    assert error(events) == sentences.NOT_SET_UP
    assert kinds(events) == ["error", "done"]
    assert model.requests == []


@pytest.mark.parametrize(
    ("status", "sentence"),
    [
        (401, sentences.KEY_REFUSED),
        (402, sentences.NO_CREDIT),
        (429, sentences.LIMIT_REACHED),
        (503, sentences.UNREACHABLE),
        (418, sentences.UNUSABLE),
    ],
)
def test_each_answer_openrouter_gives_has_its_sentence(client, model, status, sentence):
    model.script = [(status, {"error": {"message": "nope"}})]

    assert error(chat(client, "Hi")) == sentence


def test_a_model_that_cant_use_tools_says_so(client, model):
    model.script = [(404, {"error": {"message": "No endpoints found that support tool use."}})]

    assert error(chat(client, "Hi")) == sentences.NO_TOOLS


def test_an_error_sent_with_a_200_is_still_an_error(client, model):
    model.script = [(200, {"error": {"code": 429, "message": "Rate limit"}})]

    assert error(chat(client, "Hi")) == sentences.LIMIT_REACHED


@pytest.mark.parametrize(
    "reply",
    [
        (200, {"choices": []}),
        (200, {"choices": [{"message": {"content": "", "tool_calls": []}}]}),
        (200, {"unexpected": True}),
        (200, ["not", "an", "object"]),
    ],
)
def test_an_empty_or_broken_reply_gives_the_unusable_sentence(client, model, reply):
    model.script = [reply]

    assert error(chat(client, "Hi")) == sentences.UNUSABLE


def test_a_reply_that_isnt_json_gives_the_unusable_sentence(client, model, monkeypatch):
    monkeypatch.setattr(sentences, "_json", lambda response: None)
    model.script = [says("Hi")]

    assert error(chat(client, "Hi")) == sentences.UNUSABLE


def test_a_model_that_cant_be_reached_gives_the_unreachable_sentence(monkeypatch, restarted):
    monkeypatch.setenv("OPENROUTER_BASE_URL", "http://127.0.0.1:9/api/v1")
    with restarted() as other:
        events = chat(other, "Hi")

    assert error(events) == sentences.UNREACHABLE


def test_a_retry_is_offered_only_where_it_could_help(client, model):
    model.script = [(401, {}), (429, {})]

    refused = chat(client, "Hi")
    limited = chat(client, "Hi")

    assert error_event(refused)["retry"] is False
    assert error_event(limited)["retry"] is True


def test_the_key_is_in_no_answer_and_no_log(client, model, caplog):
    caplog.set_level(logging.DEBUG)
    model.script = [(401, {"error": {"message": f"Bad key {MODEL_KEY}"}}), says("Fine")]

    refused = chat(client, "Hi")
    answered = chat(client, "Hi")

    assert MODEL_KEY not in str(refused) + str(answered) + caplog.text


def test_the_key_never_goes_to_the_browser(client, model):
    model.script = [says("Fine")]

    response = client.post("/api/copilot/chat", json={"messages": [{"role": "user", "content": "Hi"}]})

    assert MODEL_KEY not in response.text
    assert MODEL_KEY not in str(response.headers)
