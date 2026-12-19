"""Pytest configuration and fixtures for AgentPulse backend tests."""

from __future__ import annotations

import os
import tempfile

# Force tests to use an isolated temporary SQLite database before app imports
_TEST_DB_FILE = os.path.join(tempfile.gettempdir(), "agentpulse_pytest.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_TEST_DB_FILE}"

from app.database.connection import SessionLocal, engine  # noqa: E402
from app.models import Base  # noqa: E402


def _create_all_tables() -> None:
    """Create every table registered on SQLAlchemy's metadata."""
    Base.metadata.create_all(bind=engine)


def _delete_all_rows() -> None:
    """Delete every row from every table (fastest reset, keeps schema)."""
    db = SessionLocal()
    try:
        for table in reversed(Base.metadata.sorted_tables):
            db.execute(table.delete())
        db.commit()
    finally:
        db.close()


def pytest_sessionstart() -> None:
    """Run once before the whole test session: ensure schema exists."""
    _create_all_tables()


def pytest_sessionfinish() -> None:
    """Run once after the whole test session: clean up the temp DB file."""
    _delete_all_rows()
    engine.dispose()
    if os.path.exists(_TEST_DB_FILE):
        try:
            os.remove(_TEST_DB_FILE)
        except OSError:
            pass


def pytest_runtest_setup(item) -> None:
    """Before each test: start from a clean database state."""
    _delete_all_rows()
