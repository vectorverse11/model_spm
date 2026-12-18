"""VMTM server: `uvicorn vmtm.main:app` from the server/ folder."""
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config
from .routers import auth, catalog, records
from .seed import init_db

log = logging.getLogger("vmtm")


@asynccontextmanager
async def lifespan(_app):
    init_db()
    for p in config.check_production_settings():
        log.warning("SETTINGS: %s", p)
    yield


app = FastAPI(title=config.APP_NAME, version=config.APP_VERSION, lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["*"],
                   allow_headers=["*"], expose_headers=["Content-Disposition", "X-Report-SHA256"])
app.include_router(auth.router)
app.include_router(catalog.router)
app.include_router(records.router)


@app.get("/health")
def health():
    return {"status": "ok", "version": config.APP_VERSION,
            "email_domain": config.ALLOWED_EMAIL_DOMAIN}
