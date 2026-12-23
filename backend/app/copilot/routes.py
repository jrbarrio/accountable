import json
from collections.abc import AsyncIterator
from typing import Annotated, Literal

from fastapi import APIRouter, Header, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, model_validator

from app.copilot import agent, changes
from app.copilot.api import AppApi

router = APIRouter(prefix="/copilot")

MOST_MESSAGES = 20
MOST_CHARACTERS = 2000


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: Annotated[str, Field(min_length=1, max_length=MOST_CHARACTERS)]


class Chat(BaseModel):
    messages: Annotated[list[Message], Field(min_length=1, max_length=MOST_MESSAGES)]

    @model_validator(mode="after")
    def ends_with_the_person(self):
        if self.messages[-1].role != "user":
            raise ValueError("The last message must be the person's.")
        return self


class Apply(BaseModel):
    changes: Annotated[list[changes.Change], Field(min_length=1, max_length=changes.MOST_ON_A_CARD)]


def _api(request: Request, time_zone: str | None) -> AppApi:
    token = request.headers["authorization"].split(" ", 1)[1]
    return AppApi(request.app, token, time_zone)


@router.post("/chat")
async def chat(data: Chat, request: Request, x_time_zone: Annotated[str | None, Header()] = None):
    config = request.app.state.copilot
    messages = [message.model_dump() for message in data.messages]
    api = _api(request, x_time_zone)

    async def events() -> AsyncIterator[str]:
        async with api:
            async for event in agent.run(config, messages, api):
                yield json.dumps(event) + "\n"

    return StreamingResponse(events(), media_type="application/x-ndjson")


@router.post("/apply")
async def apply(data: Apply, request: Request, x_time_zone: Annotated[str | None, Header()] = None):
    async with _api(request, x_time_zone) as api:
        return {"results": await changes.apply(api, data.changes)}
