"""Health check endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.connection import get_db

router = APIRouter(tags=["health"])
settings = get_settings()


@router.get("/health")
async def health_check() -> dict:
    """
    Basic health check endpoint.

    Returns:
        dict: Health status of the service.
    """
    return {
        "status": "healthy",
        "service": "agentpulse",
    }


@router.get("/health/db")
async def health_check_db(db: Annotated[Session, Depends(get_db)]) -> dict:
    """
    Health check with database connectivity verification.

    Args:
        db: Database session dependency.

    Returns:
        dict: Health status including database connectivity.
    """
    try:
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "disconnected"

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "service": "agentpulse",
        "database": db_status,
    }
