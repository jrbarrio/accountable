import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import cast

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app import seed
from app.crm import routes as crm
from app.db import Database, database_path

# There is no sign-in, so only requests addressed to this computer are answered. Otherwise a
# website could point its own name here and read the data (DNS rebinding).
HOSTS = ["localhost", "127.0.0.1"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed.fill_if_new(app.state.database)
    yield
    app.state.database.close()


def invalid_input(request: Request, error: Exception) -> Response:
    """The 422 reply: where each problem is and what it is, without repeating what was sent.

    FastAPI's own reply repeats it, and fails on NaN or on half of a two-part character.
    """
    # Only registered for RequestValidationError, but a handler is typed to take any exception
    problems = [
        {"loc": problem["loc"], "msg": problem["msg"]} for problem in cast(RequestValidationError, error).errors()
    ]
    # json.dumps writes plain ASCII, which a field's own name may need
    return Response(json.dumps({"detail": problems}), 422, media_type="application/json")


def create_app(path: Path | None = None) -> FastAPI:
    # No documentation pages: they run scripts from the internet at the same address as the data.
    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None)
    app.state.database = Database(path or database_path())
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=HOSTS)
    app.add_exception_handler(RequestValidationError, invalid_input)
    app.include_router(crm.router)
    return app
