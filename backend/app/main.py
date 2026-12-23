import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, cast

from fastapi import Depends, FastAPI, Header, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeout

from app import auth, seed, settings
from app.copilot import model as copilot_model
from app.copilot import routes as copilot
from app.crm import routes as crm
from app.crm import rules
from app.db import Database

logger = logging.getLogger("uvicorn.error")

BUILT_APP = Path(__file__).resolve().parents[2] / "frontend" / "dist"


def _hosts() -> list[str]:
    """The names the app answers to. Otherwise a website could point its own name here (DNS rebinding)."""
    render = os.environ.get("RENDER_EXTERNAL_HOSTNAME")  # its onrender.com name, when it runs there
    return ["localhost", "127.0.0.1", *([render] if render else [])]


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.supabase.check_sign_ups_are_off()
    seed.prepare(app.state.database)
    yield
    app.state.database.close()


# async, so that the time zone it sets reaches the route, which runs on another thread
async def in_senders_time_zone(x_time_zone: Annotated[str | None, Header()] = None) -> None:
    rules.use_time_zone(x_time_zone)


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


def database_unreachable(request: Request, error: Exception) -> Response:
    logger.error("The database can't be reached: %s", error)
    return JSONResponse({"detail": "Couldn't reach the database. Try again shortly."}, 503)


def no_such_address():
    raise HTTPException(404, "Not found.")


def _serve_built_app(app: FastAPI) -> None:
    """The built frontend, and nothing else from the repo. Its own pages' addresses all get the app."""
    folder = Path(os.environ.get("FRONTEND_DIST") or BUILT_APP)
    if (folder / "index.html").is_file():
        app.frontend("/", directory=folder, fallback="index.html")
    else:
        logger.info("No built app in %s, so only the API is served.", folder)


def _copilot_config() -> copilot_model.Config:
    api_key, name, base_url = settings.optional("OPENROUTER_API_KEY", "COPILOT_MODEL", "OPENROUTER_BASE_URL")
    return copilot_model.Config(
        api_key, name or copilot_model.DEFAULT_MODEL, (base_url or copilot_model.DEFAULT_BASE_URL).rstrip("/")
    )


def create_app() -> FastAPI:
    database_url, supabase_url, publishable_key = settings.required(
        "DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"
    )
    # No documentation pages: they run scripts from the internet at the same address as the data.
    app = FastAPI(title="Accountable", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.database = Database(database_url)
    app.state.supabase = auth.Supabase(supabase_url, publishable_key)
    app.state.copilot = _copilot_config()
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=_hosts())
    app.add_exception_handler(RequestValidationError, invalid_input)
    app.add_exception_handler(OperationalError, database_unreachable)
    app.add_exception_handler(PoolTimeout, database_unreachable)
    signed_in = [Depends(auth.signed_in), Depends(in_senders_time_zone)]
    app.include_router(crm.router, dependencies=signed_in)
    app.include_router(copilot.router, prefix="/api", dependencies=signed_in)
    # Otherwise the built app would be the answer to an address under /api that leads nowhere
    app.add_api_route(
        "/api/{address:path}",
        no_such_address,
        methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        include_in_schema=False,
    )
    _serve_built_app(app)
    return app
