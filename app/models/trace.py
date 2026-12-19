"""SQLAlchemy models for Agent Observability."""

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


def utc_now() -> datetime:
    """Return current UTC datetime with timezone awareness."""
    return datetime.now(UTC)


class AgentExecution(Base):
    """
    Top-level execution record for an AI agent run.

    Fields:
        id: Primary key integer
        trace_id: Unique trace identifier string
        agent_name: Name of the agent executed
        status: Execution status (e.g. pending, running, completed, failed)
        input_data: JSON-compatible input payload (dict, list, primitive, or None)
        output_data: JSON-compatible output payload or None
        started_at: Timestamp when execution began
        completed_at: Timestamp when execution finished (or None if in progress)
        duration_ms: Total execution duration in milliseconds
        error_message: Error details if execution failed
    """

    __tablename__ = "agent_executions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True, index=True)
    trace_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    agent_name: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed", index=True)
    input_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    output_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships to child execution steps and tool calls
    steps: Mapped[list["ExecutionStep"]] = relationship(
        "ExecutionStep",
        back_populates="execution",
        cascade="all, delete-orphan",
        order_by="ExecutionStep.id",
    )
    tool_calls: Mapped[list["ToolCall"]] = relationship(
        "ToolCall",
        back_populates="execution",
        cascade="all, delete-orphan",
        order_by="ToolCall.id",
    )


class ExecutionStep(Base):
    """
    Individual execution step within an agent trace.

    Fields:
        id: Primary key integer
        trace_id: Foreign key referencing agent_executions.trace_id
        step_name: Identifier or description of this step
        step_type: Category of step (e.g. reasoning, tool_call, llm_call, router)
        input_data: JSON-compatible input payload
        output_data: JSON-compatible output payload
        status: Step status (completed, failed, skipped)
        started_at: Timestamp when step began
        completed_at: Timestamp when step ended
        duration_ms: Step duration in milliseconds
        error_message: Error details if step failed
    """

    __tablename__ = "execution_steps"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True, index=True)
    trace_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("agent_executions.trace_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    step_name: Mapped[str] = mapped_column(String(128), nullable=False)
    step_type: Mapped[str] = mapped_column(String(64), nullable=False, default="step")
    input_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    output_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, default=utc_now
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    execution: Mapped["AgentExecution"] = relationship("AgentExecution", back_populates="steps")


class ToolCall(Base):
    """
    Tool invocation record associated with an agent trace.

    Fields:
        id: Primary key integer
        trace_id: Foreign key referencing agent_executions.trace_id
        tool_name: Name of the invoked tool
        input_data: JSON-compatible tool arguments
        output_data: JSON-compatible tool result
        status: Invocation status (success, error, timeout)
        duration_ms: Invocation duration in milliseconds
        error_message: Error details if tool invocation failed
    """

    __tablename__ = "tool_calls"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True, index=True)
    trace_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("agent_executions.trace_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tool_name: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    input_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    output_data: Mapped[Any] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="success")
    duration_ms: Mapped[float | None] = mapped_column(Float, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    execution: Mapped["AgentExecution"] = relationship(
        "AgentExecution", back_populates="tool_calls"
    )
