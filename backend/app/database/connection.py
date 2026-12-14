import time
from pathlib import Path
from typing import Dict, Any

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base

from app.core.config import settings

BACKEND_DIR = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_PATH = (BACKEND_DIR / "pharmaos.db").as_posix()


def _resolve_database_url(raw_url: str) -> str:
    if raw_url in {"sqlite:///./pharmaos.db", "sqlite:///pharmaos.db"}:
        return f"sqlite:///{DEFAULT_SQLITE_PATH}"
    return raw_url


RESOLVED_DATABASE_URL = _resolve_database_url(settings.DATABASE_URL)

# Engine configuration with SQLite / PostgreSQL compatibility
connect_args: Dict[str, Any] = {}
if RESOLVED_DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False, "timeout": 15}

try:
    engine = create_engine(
        RESOLVED_DATABASE_URL,
        connect_args=connect_args,
        pool_pre_ping=True,
    )
except Exception as e:
    print(f"Warning: Primary database connection failed ({e}). Falling back to local SQLite.")
    RESOLVED_DATABASE_URL = f"sqlite:///{DEFAULT_SQLITE_PATH}"
    engine = create_engine(
        RESOLVED_DATABASE_URL,
        connect_args={"check_same_thread": False, "timeout": 15},
        pool_pre_ping=True,
    )


if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def _configure_sqlite_pragmas(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        try:
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA synchronous=NORMAL")
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=15000")
            cursor.execute("PRAGMA temp_store=MEMORY")
        finally:
            cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_health(run_integrity: bool = False) -> Dict[str, Any]:
    """Execute a live SELECT 1 probe and inspect database connectivity & PRAGMA status."""
    started = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            inspector = inspect(conn)
            tables = sorted(inspector.get_table_names())

            info: Dict[str, Any] = {
                "connected": True,
                "dialect": engine.dialect.name,
                "latency_ms": latency_ms,
                "table_count": len(tables),
                "tables": tables,
            }

            if engine.dialect.name == "sqlite":
                journal_mode = conn.execute(text("PRAGMA journal_mode")).scalar()
                foreign_keys = conn.execute(text("PRAGMA foreign_keys")).scalar()
                busy_timeout = conn.execute(text("PRAGMA busy_timeout")).scalar()
                db_file = Path(DEFAULT_SQLITE_PATH)
                info.update({
                    "journal_mode": str(journal_mode),
                    "foreign_keys_enabled": bool(foreign_keys),
                    "busy_timeout_ms": int(busy_timeout or 0),
                    "database_file": db_file.name,
                    "database_size_kb": round(db_file.stat().st_size / 1024, 1) if db_file.exists() else 0.0,
                })
                if run_integrity:
                    integrity = conn.execute(text("PRAGMA quick_check")).scalar()
                    info["integrity_check"] = str(integrity)

            return info
    except Exception as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        return {
            "connected": False,
            "dialect": engine.dialect.name,
            "latency_ms": latency_ms,
            "error": str(exc),
        }
