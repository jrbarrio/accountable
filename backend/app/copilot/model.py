"""One call to the language model on OpenRouter, and what each way it can fail says to the person."""

import logging
from dataclasses import dataclass

import httpx2

logger = logging.getLogger("uvicorn.error")

DEFAULT_MODEL = "openrouter/free"
DEFAULT_BASE_URL = "https://openrouter.ai/api/v1"
CALL_SECONDS = 60

NOT_SET_UP = "The Copilot isn't set up. Ask whoever runs Accountable to add an OpenRouter key."
KEY_REFUSED = "OpenRouter didn't accept the key. Ask whoever runs Accountable to check it."
LIMIT_REACHED = (
    "OpenRouter's limit for this key has been reached. Wait a minute and try again. "
    "A free key also has a limit for the day."
)
NO_CREDIT = "OpenRouter says this key can't use that model. Ask whoever runs Accountable to choose another."
NO_TOOLS = "The Copilot's model can't use tools. Ask whoever runs Accountable to choose another."
UNREACHABLE = "Couldn't reach the model. Try again."
UNUSABLE = "The model didn't give a usable answer. Try asking again, or in other words."

# Which of the sentences each status or error code from OpenRouter means
BY_STATUS = {401: KEY_REFUSED, 403: KEY_REFUSED, 402: NO_CREDIT, 429: LIMIT_REACHED, 408: UNREACHABLE}


class ModelError(Exception):
    """A failure with the sentence to show for it."""

    def __init__(self, sentence: str, retry: bool = True):
        super().__init__(sentence)
        self.sentence = sentence
        self.retry = retry


@dataclass(frozen=True)
class Config:
    api_key: str | None
    model: str = DEFAULT_MODEL
    base_url: str = DEFAULT_BASE_URL


def _sentence_for(status: int, body: object) -> str:
    """The sentence for an error answer: from its status, or else from what OpenRouter says went wrong."""
    if status in BY_STATUS:
        return BY_STATUS[status]
    said = str(body).lower()
    if status in (400, 404) and "tool" in said:
        return NO_TOOLS
    return UNREACHABLE if status >= 500 else UNUSABLE


def _json(response: httpx2.Response) -> object:
    try:
        return response.json()
    except ValueError:
        return None


def _message_in(body: object) -> dict:
    """The model's reply from a good answer, refusing one with nothing in it."""
    if not isinstance(body, dict):
        raise ModelError(UNUSABLE)
    if isinstance(body.get("error"), dict):  # OpenRouter sometimes sends an error with a 200
        code = body["error"].get("code")
        raise ModelError(_sentence_for(code if isinstance(code, int) else 500, body["error"]))
    choices = body.get("choices")
    message = choices[0].get("message") if isinstance(choices, list) and choices else None
    if not isinstance(message, dict) or not (message.get("content") or message.get("tool_calls")):
        raise ModelError(UNUSABLE)
    return message


async def ask(config: Config, messages: list[dict], tools: list[dict], seconds: float = CALL_SECONDS) -> dict:
    """The model's next message: `content` text, or `tool_calls` it wants run, or both."""
    if not config.api_key:
        raise ModelError(NOT_SET_UP, retry=False)
    request = {"model": config.model, "messages": messages, "tools": tools}
    headers = {"Authorization": f"Bearer {config.api_key}"}
    try:
        async with httpx2.AsyncClient(timeout=seconds) as client:
            response = await client.post(f"{config.base_url}/chat/completions", json=request, headers=headers)
    except httpx2.HTTPError as error:
        # Only the kind of error: what it holds could be the request, and so the key
        logger.warning("Couldn't reach OpenRouter: %s", type(error).__name__)
        raise ModelError(UNREACHABLE) from None
    body = _json(response)
    if response.status_code >= 400:
        raise ModelError(_sentence_for(response.status_code, body), retry=response.status_code not in (401, 402, 403))
    return _message_in(body)
