from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.connection import engine, SessionLocal, check_database_health
from app.database.base import Base
from app.database.migrations import ensure_schema_migrations
from app.database.seed_data import seed_database

# Routers
from app.routers import (
    auth,
    drugs,
    trials,
    biomarkers,
    regulatory,
    molecule,
    stratification,
    assistant,
    reports,
    saved,
    analytics,
    search_history,
    sync,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: preserve existing database, apply additive migrations & create any new tables
    try:
        Base.metadata.create_all(bind=engine)
        ensure_schema_migrations(engine)
        if settings.ENABLE_DEV_SEED:
            db = SessionLocal()
            try:
                seed_database(db)
            finally:
                db.close()
        print("✓ PharmaOS Database ready (existing records preserved).")
    except Exception as e:
        print(f"! Database initialization error: {e}")
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Pharmaceutical, Oncology & Clinical Research Intelligence Platform.",
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
)

# CORS Configuration — supports Expo mobile & desktop web
allow_origins = settings.cors_origins_list
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=(allow_origins != ["*"]),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


# Register All API Routers under /api
app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(drugs.router, prefix=settings.API_V1_PREFIX)
app.include_router(trials.router, prefix=settings.API_V1_PREFIX)
app.include_router(biomarkers.router, prefix=settings.API_V1_PREFIX)
app.include_router(regulatory.router, prefix=settings.API_V1_PREFIX)
app.include_router(molecule.router, prefix=settings.API_V1_PREFIX)
app.include_router(stratification.router, prefix=settings.API_V1_PREFIX)
app.include_router(assistant.router, prefix=settings.API_V1_PREFIX)
app.include_router(reports.router, prefix=settings.API_V1_PREFIX)
app.include_router(saved.router, prefix=settings.API_V1_PREFIX)
app.include_router(analytics.router, prefix=settings.API_V1_PREFIX)
app.include_router(search_history.router, prefix=settings.API_V1_PREFIX)
app.include_router(sync.router, prefix=settings.API_V1_PREFIX)


@app.get("/")
def root():
    return {
        "platform": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "endpoints": {
            "auth": f"{settings.API_V1_PREFIX}/auth",
            "drugs": f"{settings.API_V1_PREFIX}/drugs",
            "trials": f"{settings.API_V1_PREFIX}/trials",
            "biomarkers": f"{settings.API_V1_PREFIX}/biomarkers",
            "regulatory": f"{settings.API_V1_PREFIX}/regulatory",
            "molecule": f"{settings.API_V1_PREFIX}/molecule",
            "stratification": f"{settings.API_V1_PREFIX}/stratification",
            "assistant": f"{settings.API_V1_PREFIX}/assistant",
            "reports": f"{settings.API_V1_PREFIX}/reports",
            "saved": f"{settings.API_V1_PREFIX}/saved",
            "analytics": f"{settings.API_V1_PREFIX}/analytics",
            "search_history": f"{settings.API_V1_PREFIX}/search-history",
            "sync_ws": f"{settings.API_V1_PREFIX}/sync/ws",
        },
    }


@app.get("/health")
def health_check():
    db_health = check_database_health(run_integrity=False)
    payload = {
        "status": "healthy" if db_health.get("connected") else "degraded",
        "service": "pharmaos-backend",
        "version": settings.VERSION,
        "database": db_health,
    }
    if not db_health.get("connected"):
        return JSONResponse(status_code=503, content=payload)
    return payload


@app.get(f"{settings.API_V1_PREFIX}/health/db")
def database_health_check():
    db_health = check_database_health(run_integrity=True)
    if not db_health.get("connected"):
        return JSONResponse(status_code=503, content={"status": "disconnected", "database": db_health})
    return {"status": "connected", "database": db_health}
