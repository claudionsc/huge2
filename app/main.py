from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request

from app.core.config import get_settings
from app.core.database import init_db, close_db
from app.api.routes import router

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield
    await close_db()


app = FastAPI(
    title=settings.app_name,
    description="ALVI - Software House Website",
    version="0.1.0",
    lifespan=lifespan,
    # Trust proxy headers (X-Forwarded-Proto, X-Forwarded-For) from Cloud Run
    proxy_headers=True,
)


class ProxyHeadersMiddleware(BaseHTTPMiddleware):
    """
    Middleware to trust X-Forwarded-Proto and X-Forwarded-For headers from Cloud Run.
    This ensures url_for('static', ...) generates HTTPS URLs when behind a proxy.
    """
    async def dispatch(self, request: Request, call_next):
        # Cloud Run sends X-Forwarded-Proto header
        forwarded_proto = request.headers.get("x-forwarded-proto")
        if forwarded_proto:
            # Update the request's URL scheme
            request.scope["scheme"] = forwarded_proto.split(",")[0].strip()
        
        # Also handle X-Forwarded-For for client IP
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            request.scope["client"] = (forwarded_for.split(",")[0].strip(), 0)
        
        response = await call_next(request)
        return response


app.add_middleware(ProxyHeadersMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="app/static"), name="static")
app.include_router(router)