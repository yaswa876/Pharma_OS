from pathlib import Path
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_PATH = (BACKEND_DIR / "pharmaos.db").as_posix()


def _resolve_database_url(raw_url: str) -> str:
    if raw_url in {"sqlite:///./pharmaos.db", "sqlite:///pharmaos.db"}:
        return f"sqlite:///{DEFAULT_SQLITE_PATH}"
    return raw_url


RESOLVED_DATABASE_URL = _resolve_database_url(settings.DATABASE_URL)

# Engine configuration with sqlite/postgres compatibility
connect_args = {}
if RESOLVED_DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

try:
    engine = create_engine(
        RESOLVED_DATABASE_URL,
        connect_args=connect_args,
        pool_pre_ping=True,
    )
except Exception as e:
    print(f"Warning: Primary database connection failed ({e}). Falling back to local SQLite.")
    engine = create_engine(
        f"sqlite:///{DEFAULT_SQLITE_PATH}",
        connect_args={"check_same_thread": False},
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
