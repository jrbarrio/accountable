from fastapi import APIRouter

from app.crm.routes import activities, contacts, dashboard, deals, organizations

router = APIRouter(prefix="/api")
for module in (organizations, contacts, deals, activities, dashboard):
    router.include_router(module.router)
