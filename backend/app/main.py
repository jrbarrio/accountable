from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from app import seed
from app.crm import routes as crm
from app.db import Database, database_path


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed.fill_if_new(app.state.database)
    yield
    app.state.database.close()


def create_app(path: Path | None = None) -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.database = Database(path or database_path())
    app.include_router(crm.router)
    return app
