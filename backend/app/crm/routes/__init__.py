from fastapi import APIRouter

from app.crm.routes import activities, contacts, dashboard, deals, organizations, search

router = APIRouter(prefix="/api")
for module in (organizations, contacts, deals, activities, dashboard, search):
    router.include_router(module.router)
