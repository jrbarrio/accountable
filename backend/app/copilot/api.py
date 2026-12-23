"""The app's own API, called in the same process as the signed-in person."""

from datetime import date

import httpx2
from fastapi import FastAPI


class ApiRefused(Exception):
    """The API said no, with a sentence the person can read."""

    def __init__(self, status: int, sentence: str):
        super().__init__(sentence)
        self.status = status
        self.sentence = sentence


def _sentence_in(response: httpx2.Response) -> str:
    try:
        detail = response.json().get("detail")
    except (ValueError, AttributeError):
        detail = None
    if isinstance(detail, str):
        return detail
    return "Check the values and try again." if response.status_code == 422 else "Something went wrong."


class AppApi:
    """Calls the routes with the person's own token, so the Copilot can do no more than they can."""

    def __init__(self, app: FastAPI, token: str, time_zone: str | None):
        headers = {"Authorization": f"Bearer {token}"}
        if time_zone:
            headers["X-Time-Zone"] = time_zone
        # The same name the app's own host check lets in. A route that breaks comes back as a 500,
        # which fails the one tool, and doesn't end the answer.
        self._client = httpx2.AsyncClient(
            transport=httpx2.ASGITransport(app=app, raise_app_exceptions=False),
            base_url="http://localhost",
            headers=headers,
        )

    async def __aenter__(self):
        return self

    async def __aexit__(self, *error):
        await self._client.aclose()

    async def call(self, method: str, path: str, **options):
        response = await self._client.request(method, f"/api{path}", **options)
        if response.status_code >= 400:
            raise ApiRefused(response.status_code, _sentence_in(response))
        return response.json()

    async def get(self, path: str, **params):
        return await self.call("GET", path, params=params or None)

    async def today(self) -> date:
        """The date where the person is, as the app works it out"""
        return date.fromisoformat((await self.get("/dashboard"))["today"])
