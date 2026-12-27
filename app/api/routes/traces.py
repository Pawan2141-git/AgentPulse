"""API routes for Agent Observability traces."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.routes.auth import get_optional_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.trace import (
    AgentRunRequest,
    PaginatedTracesResponse,
    TraceCreate,
    TraceDetailResponse,
    TraceStatsResponse,
    TraceSuggestionsResponse,
    TraceSummaryResponse,
    WorkspaceSuggestionsResponse,
)
from app.services.suggestion_service import (
    generate_trace_suggestions,
    generate_workspace_ai_suggestions,
    generate_workspace_suggestions,
)
from app.services.trace_service import (
    TraceAlreadyExistsError,
    TraceNotFoundError,
    create_trace,
    delete_trace_by_id,
    get_trace_by_id,
    get_trace_stats,
    list_traces,
    run_agent_and_trace,
)

router = APIRouter(prefix="/traces", tags=["traces"])


@router.post(
    "",
    response_model=TraceDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new agent execution trace",
    description="Store a new agent execution trace along with optional execution steps and tool calls.",
)
async def create_new_trace(
    payload: TraceCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> TraceDetailResponse:
    """Create and persist a new agent execution trace."""
    try:
        trace = create_trace(
            db=db,
            payload=payload,
            user_id=current_user.id if current_user else None,
        )
        return TraceDetailResponse.model_validate(trace)
    except TraceAlreadyExistsError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.post(
    "/run",
    response_model=TraceDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Run a live agent prompt and record its trace",
    description="Execute an agent prompt against the local AI gateway and persist the resulting trace.",
)
async def run_live_agent(
    payload: AgentRunRequest,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> TraceDetailResponse:
    """Run an agent turn from the dashboard and return the persisted trace."""
    trace = await run_agent_and_trace(
        db=db,
        payload=payload,
        user_id=current_user.id if current_user else None,
    )
    return TraceDetailResponse.model_validate(trace)


@router.get(
    "",
    response_model=PaginatedTracesResponse,
    status_code=status.HTTP_200_OK,
    summary="List stored traces with pagination",
    description="Retrieve stored agent execution traces with pagination and optional filtering.",
)
async def get_traces(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
    page: int = Query(default=1, ge=1, description="Page number (1-indexed)"),
    page_size: int = Query(default=20, ge=1, le=100, description="Items per page (max 100)"),
    agent_name: str | None = Query(default=None, description="Filter traces by agent name"),
    status_filter: str | None = Query(
        default=None, alias="status", description="Filter traces by status"
    ),
) -> PaginatedTracesResponse:
    """Return paginated list of agent execution traces."""
    result = list_traces(
        db=db,
        page=page,
        page_size=page_size,
        agent_name=agent_name,
        status=status_filter,
        user_id=current_user.id if current_user else None,
    )
    items = [TraceSummaryResponse.model_validate(item) for item in result["items"]]
    return PaginatedTracesResponse(
        items=items,
        total=result["total"],
        page=result["page"],
        page_size=result["page_size"],
        total_pages=result["total_pages"],
    )


@router.get(
    "/stats",
    response_model=TraceStatsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get aggregated trace statistics",
    description="Return global metrics, status breakdown, agent distribution, and timeline buckets.",
)
async def get_stats(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> TraceStatsResponse:
    """Return aggregated observability metrics across all stored traces."""
    return TraceStatsResponse.model_validate(
        get_trace_stats(db=db, user_id=current_user.id if current_user else None)
    )


@router.get(
    "/suggestions",
    response_model=WorkspaceSuggestionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get actionable client suggestions across traces",
    description="Analyze the signed-in user's traces and return health score plus improvement tips.",
)
async def get_suggestions(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> WorkspaceSuggestionsResponse:
    """Return automated client optimization suggestions for the current user."""
    result = generate_workspace_suggestions(
        db=db,
        user_id=current_user.id if current_user else None,
    )
    return WorkspaceSuggestionsResponse.model_validate(result)


@router.post(
    "/suggestions/ai",
    response_model=TraceSuggestionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate live AI review suggestions across workspace traces",
    description="Call local AI gateway (OmniRoute -> FreeLLMAPI -> Ollama) to review workspace health.",
)
async def get_workspace_ai_review(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> TraceSuggestionsResponse:
    """Return live AI review summary + rule-based suggestions for the current user."""
    result = await generate_workspace_ai_suggestions(
        db=db,
        user_id=current_user.id if current_user else None,
    )
    return TraceSuggestionsResponse.model_validate(result)


@router.get(
    "/{trace_id}",
    response_model=TraceDetailResponse,
    status_code=status.HTTP_200_OK,
    summary="Get trace details by trace_id",
    description="Retrieve a specific trace with its execution steps and tool calls.",
)
async def get_trace(
    trace_id: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> TraceDetailResponse:
    """Return a single trace by trace_id including steps and tool calls."""
    # Basic input validation for trace_id
    if not trace_id or not trace_id.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="trace_id cannot be empty",
        )

    try:
        trace = get_trace_by_id(
            db=db,
            trace_id=trace_id,
            user_id=current_user.id if current_user else None,
        )
        return TraceDetailResponse.model_validate(trace)
    except TraceNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc


@router.post(
    "/{trace_id}/suggestions",
    response_model=TraceSuggestionsResponse,
    status_code=status.HTTP_200_OK,
    summary="Generate diagnostic suggestions for a specific trace",
    description="Return rule-based recommendations and optional local AI review for a single trace.",
)
async def get_trace_ai_suggestions(
    trace_id: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
    use_ai: bool = Query(default=True, description="Include optional OmniRoute AI summary"),
) -> TraceSuggestionsResponse:
    """Return targeted suggestions and optional AI review for one trace."""
    try:
        trace = get_trace_by_id(
            db=db,
            trace_id=trace_id,
            user_id=current_user.id if current_user else None,
        )
    except TraceNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc

    result = await generate_trace_suggestions(trace=trace, use_ai=use_ai)
    return TraceSuggestionsResponse.model_validate(result)


@router.delete(
    "/{trace_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a trace by trace_id",
    description="Delete a stored trace along with its execution steps and tool calls.",
)
async def delete_trace(
    trace_id: str,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)] = None,
) -> None:
    """Delete a trace by trace_id."""
    if not trace_id or not trace_id.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="trace_id cannot be empty",
        )
    try:
        delete_trace_by_id(
            db=db,
            trace_id=trace_id,
            user_id=current_user.id if current_user else None,
        )
    except TraceNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
