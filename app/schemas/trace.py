"""Pydantic schemas for Agent Observability."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


def generate_trace_id() -> str:
    """Generate a unique trace identifier with 'trc_' prefix."""
    return f"trc_{uuid.uuid4().hex[:16]}"


# ---------------------------------------------------------------------------
# ExecutionStep Schemas
# ---------------------------------------------------------------------------


class ExecutionStepBase(BaseModel):
    """Base fields for an execution step."""

    step_name: str = Field(
        ..., min_length=1, max_length=128, description="Name or identifier of the step"
    )
    step_type: str = Field(
        default="step",
        max_length=64,
        description="Category of the step (e.g. reasoning, tool_call, llm_call)",
    )
    input_data: Any = Field(default=None, description="Input payload passed into this step")
    output_data: Any = Field(default=None, description="Output payload produced by this step")
    status: str = Field(
        default="completed",
        max_length=32,
        description="Status of the step (e.g. completed, failed, skipped)",
    )
    started_at: datetime | None = Field(default=None, description="Start timestamp of the step")
    completed_at: datetime | None = Field(
        default=None, description="Completion timestamp of the step"
    )
    duration_ms: float | None = Field(default=None, ge=0.0, description="Duration in milliseconds")
    error_message: str | None = Field(default=None, description="Error message if this step failed")


class ExecutionStepCreate(ExecutionStepBase):
    """Schema for creating an execution step within a trace."""

    pass


class ExecutionStepResponse(ExecutionStepBase):
    """Schema for returning an execution step in API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    trace_id: str


# ---------------------------------------------------------------------------
# ToolCall Schemas
# ---------------------------------------------------------------------------


class ToolCallBase(BaseModel):
    """Base fields for a tool call."""

    tool_name: str = Field(
        ..., min_length=1, max_length=128, description="Name of the invoked tool"
    )
    input_data: Any = Field(default=None, description="Input arguments provided to the tool")
    output_data: Any = Field(default=None, description="Output/result returned by the tool")
    status: str = Field(
        default="success",
        max_length=32,
        description="Status of the tool call (e.g. success, error, timeout)",
    )
    duration_ms: float | None = Field(
        default=None, ge=0.0, description="Duration of the tool call in milliseconds"
    )
    error_message: str | None = Field(
        default=None, description="Error message if the tool call failed"
    )


class ToolCallCreate(ToolCallBase):
    """Schema for creating a tool call within a trace."""

    pass


class ToolCallResponse(ToolCallBase):
    """Schema for returning a tool call in API responses."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    trace_id: str


# ---------------------------------------------------------------------------
# AgentExecution (Trace) Schemas
# ---------------------------------------------------------------------------


class TraceCreate(BaseModel):
    """
    Schema for creating a new agent execution trace.

    If `trace_id` is omitted, the platform automatically generates a unique ID.
    Optional nested execution `steps` and `tool_calls` can be supplied on creation.
    """

    trace_id: str | None = Field(
        default=None,
        max_length=64,
        description="Optional client-provided unique trace ID. Auto-generated if omitted.",
    )
    agent_name: str = Field(..., min_length=1, max_length=128, description="Name of the agent")
    status: str = Field(
        default="completed",
        max_length=32,
        description="Execution status (e.g. pending, running, completed, failed)",
    )
    input_data: Any = Field(default=None, description="Input provided to the agent execution")
    output_data: Any = Field(default=None, description="Output produced by the agent execution")
    started_at: datetime | None = Field(
        default=None, description="Start timestamp of the execution"
    )
    completed_at: datetime | None = Field(
        default=None, description="Completion timestamp of the execution"
    )
    duration_ms: float | None = Field(
        default=None, ge=0.0, description="Execution duration in milliseconds"
    )
    error_message: str | None = Field(default=None, description="Error message if execution failed")
    steps: list[ExecutionStepCreate] = Field(
        default_factory=list, description="Nested execution steps"
    )
    tool_calls: list[ToolCallCreate] = Field(default_factory=list, description="Nested tool calls")


class TraceSummaryResponse(BaseModel):
    """Summary schema for listing traces in paginated views."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    trace_id: str
    agent_name: str
    status: str
    input_data: Any = None
    output_data: Any = None
    started_at: datetime
    completed_at: datetime | None = None
    duration_ms: float | None = None
    error_message: str | None = None


class TraceDetailResponse(TraceSummaryResponse):
    """Detailed schema for a specific trace, including execution steps and tool calls."""

    model_config = ConfigDict(from_attributes=True)

    steps: list[ExecutionStepResponse] = Field(default_factory=list)
    tool_calls: list[ToolCallResponse] = Field(default_factory=list)


class PaginatedTracesResponse(BaseModel):
    """Paginated response containing a list of traces and pagination metadata."""

    items: list[TraceSummaryResponse]
    total: int = Field(..., ge=0, description="Total number of matching traces")
    page: int = Field(..., ge=1, description="Current page number (1-indexed)")
    page_size: int = Field(..., ge=1, description="Number of items per page")
    total_pages: int = Field(..., ge=0, description="Total number of pages")


class AgentStatsItem(BaseModel):
    """Aggregated metrics for a single agent."""

    agent_name: str
    total_traces: int
    completed: int
    failed: int
    running: int
    pending: int
    success_rate: float
    avg_duration_ms: float | None = None
    last_seen: datetime | None = None


class TraceTimelinePoint(BaseModel):
    """Time-bucketed execution counts and latency."""

    bucket: str
    total: int
    completed: int
    failed: int
    avg_duration_ms: float | None = None


class TraceStatsResponse(BaseModel):
    """Global aggregated observability metrics across all traces."""

    total_traces: int
    completed_count: int
    failed_count: int
    running_count: int
    pending_count: int
    success_rate: float
    avg_duration_ms: float | None = None
    p95_duration_ms: float | None = None
    total_steps: int
    total_tool_calls: int
    unique_agents: int
    status_breakdown: dict[str, int]
    agents: list[AgentStatsItem]
    timeline: list[TraceTimelinePoint]


class AgentRunRequest(BaseModel):
    """Payload to execute a live agent prompt from the dashboard and record its trace."""

    agent_name: str = Field(..., min_length=1, max_length=128)
    prompt: str = Field(..., min_length=1, max_length=4000)
    model: str = Field(default="unlimited", min_length=1, max_length=128)


class SuggestionItem(BaseModel):
    """Single actionable recommendation surfaced to the client."""

    id: str
    severity: str
    category: str
    title: str
    description: str
    action: str
    impact: str
    agent_name: str | None = None
    metric_value: str | None = None


class WorkspaceSuggestionsResponse(BaseModel):
    """Aggregated health score and optimization suggestions across a user's traces."""

    health_score: int
    total_analyzed: int
    suggestions: list[SuggestionItem]


class TraceSuggestionsResponse(BaseModel):
    """Suggestions and optional AI review summary for a single trace."""

    trace_id: str
    health_score: int
    ai_summary: str | None = None
    source: str
    suggestions: list[SuggestionItem]
