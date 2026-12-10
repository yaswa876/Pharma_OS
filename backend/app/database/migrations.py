"""
Safe, additive database schema migrations that preserve all existing data
in both SQLite and PostgreSQL without dropping or recreating tables.
"""

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


USER_COLUMN_DDL_SQLITE = {
    "is_verified": "ALTER TABLE users ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT 1",
    "verification_code_hash": "ALTER TABLE users ADD COLUMN verification_code_hash VARCHAR(255)",
    "verification_expires_at": "ALTER TABLE users ADD COLUMN verification_expires_at DATETIME",
    "reset_code_hash": "ALTER TABLE users ADD COLUMN reset_code_hash VARCHAR(255)",
    "reset_expires_at": "ALTER TABLE users ADD COLUMN reset_expires_at DATETIME",
    "preferences_json": "ALTER TABLE users ADD COLUMN preferences_json TEXT",
}

USER_COLUMN_DDL_POSTGRES = {
    "is_verified": "ALTER TABLE users ADD COLUMN is_verified BOOLEAN NOT NULL DEFAULT TRUE",
    "verification_code_hash": "ALTER TABLE users ADD COLUMN verification_code_hash VARCHAR(255)",
    "verification_expires_at": "ALTER TABLE users ADD COLUMN verification_expires_at TIMESTAMP",
    "reset_code_hash": "ALTER TABLE users ADD COLUMN reset_code_hash VARCHAR(255)",
    "reset_expires_at": "ALTER TABLE users ADD COLUMN reset_expires_at TIMESTAMP",
    "preferences_json": "ALTER TABLE users ADD COLUMN preferences_json TEXT",
}


def ensure_schema_migrations(engine: Engine) -> None:
    """Apply additive column migrations safely to existing tables."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    ddl_map = USER_COLUMN_DDL_SQLITE if engine.dialect.name == "sqlite" else USER_COLUMN_DDL_POSTGRES

    if "users" in existing_tables:
        existing_cols = {col["name"] for col in inspector.get_columns("users")}
        with engine.begin() as conn:
            for col_name, ddl in ddl_map.items():
                if col_name not in existing_cols:
                    conn.execute(text(ddl))
