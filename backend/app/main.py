from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.connection import engine, SessionLocal
from app.database.base import Base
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
    analytics
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Ensure tables exist and seed baseline intelligence data
    try:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        seed_database(db)
        db.close()
        print("✓ PharmaOS Database initialized and seeded successfully.")
    except Exception as e:
        print(f"! Database initialization note: {e}")
    yield
    # Shutdown logic if any

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Enterprise AI-Powered Drug Intelligence Platform for Pharmaceutical, Oncology & Clinical Research.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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

@app.get("/")
def root():
    return {
        "platform": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "documentation": "/docs",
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
        }
    }

@app.get("/health")
def health_check():
    return {"status": "healthy", "service": "pharmaos-backend"}
