"""Add user verification/reset/preferences columns, user_sessions, and search_history tables

Revision ID: 20261210_0001
Revises:
Create Date: 2026-12-10
"""

from alembic import op
import sqlalchemy as sa


revision = "20261210_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "users" in tables:
        cols = {c["name"] for c in inspector.get_columns("users")}
        if "is_verified" not in cols:
            op.add_column("users", sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.true()))
        if "verification_code_hash" not in cols:
            op.add_column("users", sa.Column("verification_code_hash", sa.String(255), nullable=True))
        if "verification_expires_at" not in cols:
            op.add_column("users", sa.Column("verification_expires_at", sa.DateTime(), nullable=True))
        if "reset_code_hash" not in cols:
            op.add_column("users", sa.Column("reset_code_hash", sa.String(255), nullable=True))
        if "reset_expires_at" not in cols:
            op.add_column("users", sa.Column("reset_expires_at", sa.DateTime(), nullable=True))
        if "preferences_json" not in cols:
            op.add_column("users", sa.Column("preferences_json", sa.Text(), nullable=True))

    if "user_sessions" not in tables:
        op.create_table(
            "user_sessions",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("jti", sa.String(128), unique=True, nullable=False, index=True),
            sa.Column("refresh_token_hash", sa.String(255), nullable=False),
            sa.Column("device_name", sa.String(255), nullable=False, server_default="Unknown Device"),
            sa.Column("platform", sa.String(64), nullable=False, server_default="web"),
            sa.Column("device_info", sa.String(500), nullable=True),
            sa.Column("ip_address", sa.String(100), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("last_active_at", sa.DateTime(), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("revoked_at", sa.DateTime(), nullable=True),
        )

    if "search_history" not in tables:
        op.create_table(
            "search_history",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True),
            sa.Column("query", sa.String(255), nullable=False),
            sa.Column("category", sa.String(50), nullable=False, server_default="All"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("search_history")
    op.drop_table("user_sessions")

