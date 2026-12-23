"""One question: ask the model, run the tools it calls, and report each step as it happens."""

import asyncio
import logging
import time
from collections.abc import AsyncIterator

from app.copilot import model, prompt, tools
from app.copilot.api import ApiRefused, AppApi
from app.copilot.changes import Card

logger = logging.getLogger("uvicorn.error")

MOST_ROUNDS = 8
QUESTION_SECONDS = 120


def _error(error: model.ModelError) -> dict:
    return {"type": "error", "message": error.sentence, "retry": error.retry}


async def _run_call(call: dict, api: AppApi, card: Card, seconds: float) -> tuple[bool, str]:
    function = call.get("function") or {}
    try:
        return await asyncio.wait_for(
            tools.run(function.get("name", ""), function.get("arguments"), api, card), seconds
        )
    except TimeoutError:
        raise model.ModelError(model.UNREACHABLE) from None


async def _round(config, conversation: list[dict], api: AppApi, card: Card, until: float) -> AsyncIterator[dict]:
    """Asks the model once, and runs what it calls. Ends with `text` when it has answered."""
    seconds = until - time.monotonic()
    if seconds <= 0:
        raise model.ModelError(model.UNREACHABLE)
    reply = await model.ask(config, conversation, tools.for_model(), min(seconds, model.CALL_SECONDS))
    calls = reply.get("tool_calls") or []
    if not calls:
        yield {"type": "text", "text": reply.get("content") or ""}
        return
    conversation.append({"role": "assistant", "content": reply.get("content"), "tool_calls": calls})
    for call in calls:
        function = call.get("function") or {}
        yield {"type": "tool", "name": function.get("name", ""), "arguments": function.get("arguments") or "{}"}
        ok, content = await _run_call(call, api, card, max(until - time.monotonic(), 0.01))
        yield {"type": "tool_result", "name": function.get("name", ""), "ok": ok}
        conversation.append({"role": "tool", "tool_call_id": call.get("id", ""), "content": content})


async def _answer(config, messages: list[dict], api: AppApi) -> AsyncIterator[dict]:
    until = time.monotonic() + QUESTION_SECONDS
    conversation = [prompt.system_message(await api.today()), *messages]
    card = Card()
    for _ in range(MOST_ROUNDS):
        answered = False
        async for event in _round(config, conversation, api, card, until):
            answered = event["type"] == "text"
            yield event
        if answered:
            if card.lines:
                yield {"type": "proposal", "changes": card.lines}
            return
    raise model.ModelError(model.UNUSABLE)


async def run(config, messages: list[dict], api: AppApi) -> AsyncIterator[dict]:
    """The events of a question, always ending with `done`."""
    try:
        async for event in _answer(config, messages, api):
            yield event
    except model.ModelError as error:
        yield _error(error)
    except ApiRefused as refusal:  # the app's own API failed before any tool ran
        logger.error("The Copilot couldn't read today's date: %s", refusal.sentence)
        yield _error(model.ModelError(model.UNUSABLE))
    yield {"type": "done"}
