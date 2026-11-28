from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from backend.database import Base, engine
from backend.models import FocusProfile
from backend.routes.profiles import router as profiles_router
from backend.routes.sessions import router as sessions_router
from backend.routes.events import router as events_router
from backend.routes.analytics import router as analytics_router
from backend.routes.reports import router as reports_router
from backend.database import SessionLocal


PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_ROOT = PROJECT_ROOT / "frontend"


@asynccontextmanager
async def lifespan(application: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_default_profiles()
    yield


def seed_default_profiles() -> None:
    defaults = [
        {
            "name": "Study Mode",
            "blocked_websites": ["instagram.com", "reddit.com", "tiktok.com"],
            "allowed_websites": ["coursera.org", "khanacademy.org", "wikipedia.org"],
            "allowed_youtube_channels": [],
            "timer_duration": 50,
            "strict_mode": False,
        },
        {
            "name": "Creative Mode",
            "blocked_websites": ["facebook.com", "instagram.com", "twitter.com", "x.com"],
            "allowed_websites": ["pinterest.com", "behance.net", "dribbble.com"],
            "allowed_youtube_channels": [],
            "timer_duration": 90,
            "strict_mode": False,
        },
        {
            "name": "Coding Mode",
            "blocked_websites": ["instagram.com", "reddit.com", "youtube.com"],
            "allowed_websites": ["github.com", "stackoverflow.com", "docs.python.org"],
            "allowed_youtube_channels": [],
            "timer_duration": 60,
            "strict_mode": False,
        },
        {
            "name": "Deep Work Mode",
            "blocked_websites": [],
            "allowed_websites": [],
            "allowed_youtube_channels": [],
            "timer_duration": 90,
            "strict_mode": True,
        },
    ]

    db = SessionLocal()
    try:
        for profile_data in defaults:
            exists = db.query(FocusProfile).filter(FocusProfile.name == profile_data["name"]).first()
            if exists is None:
                db.add(FocusProfile(**profile_data))
        db.commit()
    finally:
        db.close()


app = FastAPI(
    title="FocusGuard API",
    description="Local backend for the FocusGuard browser extension.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^chrome-extension://[a-zA-Z0-9]+$",
    allow_origins=[
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.mount(
    "/static",
    StaticFiles(directory=str(FRONTEND_ROOT / "static")),
    name="static",
)

app.include_router(profiles_router)
app.include_router(sessions_router)
app.include_router(events_router)
app.include_router(analytics_router)
app.include_router(reports_router)


@app.get("/dashboard")
def dashboard() -> FileResponse:
    return FileResponse(FRONTEND_ROOT / "index.html")


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(FRONTEND_ROOT / "index.html")


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "service": "FocusGuard",
        "version": app.version,
    }
