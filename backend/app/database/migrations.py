"""
Safe, additive database schema migrations that preserve all existing data
in both SQLite and PostgreSQL without dropping or recreating tables.
"""

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


USER_ADDITIVE_COLUMNS = [
    ("is_verified", "BOOLEAN NOT NULL DEFAULT 1", "BOOLEAN NOT NULL DEFAULT TRUE"),
    ("verification_code_hash", "VARCHAR(255)", "VARCHAR(255)"),
    ("verification_expires_at", "DATETIME", "TIMESTAMP"),
    ("reset_code_hash", "VARCHAR(255)", "VARCHAR(255)"),
    ("reset_expires_at", "DATETIME", "TIMESTAMP"),
    ("preferences_json", "TEXT", "TEXT"),
]


def ensure_schema_migrations(engine: Engine) -> None:
    """Apply additive column migrations safely to existing tables."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    is_sqlite = engine.dialect.name == "sqlite"

    if "users" in existing_tables:
        existing_cols = {col["name"] for col in inspector.get_columns("users")}
        with engine.begin() as conn:
            for col_name, sqlite_def, pg_def in USER_ADDITIVE_COLUMNS:
                if col_name not in existing_cols:
                    col_def = sqlite_def if is_sqlite else pg_def
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}"))

