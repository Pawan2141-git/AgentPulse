"""Tracer for AgentPulse SDK.

Responsible for collecting trace data, steps, and tool calls
and submitting them to the backend when the tracing session ends.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from .config import SDKConfig
from .exceptions import AgentPulseError
from .transport import Transport


def _utc_now() -> datetime:
    """Return current UTC datetime with timezone awareness."""
    return datetime.now(timezone.utc)


def _generate_trace_id() -> str:
    """Generate a unique trace ID using UUID4 hex."""
    import uuid
    return f"trc_{uuid.uuid4().hex[:16]}"


class StepRecord:
    """Intermediate record for a single step being tracked."""
    __slots__ = ("name", "step_type", "input_data", "output_data", "started_at",
                 "completed_at", "duration_ms", "error_message", "status")

    def __init__(
        self,
        name: str,
        step_type: str = "step",
        input_data: Any = None,
        output_data: Any = None,
    ):
        self.name = name
        self.step_type = step_type
        self.input_data = input_data
        self.output_data = output_data
        self.started_at: Optional[datetime] = None
        self.completed_at: Optional[datetime] = None
        self.duration_ms: Optional[float] = None
        self.error_message: Optional[str] = None
        self.status: str = "completed"

    def start(self) -> None:
        """Mark the step start time."""
        self.started_at = _utc_now()

    def complete(
        self,
        output_data: Any = None,
        error_message: Optional[str] = None,
        status: str = "completed",
    ) -> None:
        """Mark the step as complete."""
        self.completed_at = _utc_now()
        self.output_data = output_data if output_data is not None else self.output_data
        self.error_message = error_message
        self.status = status
        if self.started_at:
            delta = self.completed_at - self.started_at
            self.duration_ms = delta.total_seconds() * 1000.0


class ToolRecord:
    """Intermediate record for a tool call being tracked."""
    __slots__ = ("tool_name", "input_data", "output_data", "started_at",
                 "completed_at", "duration_ms", "status", "error_message")

    def __init__(self, tool_name: str):
        self.tool_name = tool_name
        self.input_data: Optional[Any] = None
        self.output_data: Optional[Any] = None
        self.started_at: Optional[datetime] = None
        self.completed_at: Optional[datetime] = None
        self.duration_ms: Optional[float] = None
        self.status: str = "success"
        self.error_message: Optional[str] = None

    def start(self) -> None:
        """Mark the tool call start time."""
        self.started_at = _utc_now()

    def complete(
        self,
        output_data: Any = None,
        error_message: Optional[str] = None,
        status: str = "success",
    ) -> None:
        """Mark the tool call as complete."""
        self.completed_at = _utc_now()
        self.output_data = output_data if output_data is not None else self.output_data
        self.error_message = error_message
        self.status = status
        if self.started_at:
            delta = self.completed_at - self.started_at
            self.duration_ms = delta.total_seconds() * 1000.0


class StepContext:
    """Context manager for a single step within a trace."""

    def __init__(self, record: StepRecord, tracer):
        self._record = record
        self._tracer = tracer

    def __enter__(self):
        """Mark step start and return the context for operations."""
        self._record.start()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Complete the step, recording any exception if present."""
        if exc_type is not None:
            # An exception occurred — record it
            self._record.complete(
                error_message=str(exc_val),
                status="failed",
            )
        else:
            self._record.complete()
        # Return None to propagate any exception
        return None

    def complete(
        self,
        output_data: Any = None,
        error_message: Optional[str] = None,
        status: str = "completed",
    ) -> None:
        """
        Manually complete the step from outside the context manager.

        Args:
            output_data: The output/result of this step.
            error_message: Error message if the step failed.
            status: Status string (e.g. completed, failed, skipped).
        """
        self._record.complete(
            output_data=output_data,
            error_message=error_message,
            status=status,
        )

    @property
    def status(self) -> str:
        """Return the current step status."""
        return self._record.status


class ToolContext:
    """Context manager for a single tool call within a trace."""

    def __init__(self, record: ToolRecord, tracer):
        self._record = record
        self._tracer = tracer

    def __enter__(self):
        """Mark tool call start and return the context."""
        self._record.start()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Complete the tool call, recording any exception if present."""
        if exc_type is not None:
            self._record.complete(
                error_message=str(exc_val),
                status="failed",
            )
        else:
            self._record.complete()
        return None

    def complete(
        self,
        output_data: Any = None,
        error_message: Optional[str] = None,
        status: str = "success",
    ) -> None:
        """
        Manually complete the tool call from outside the context manager.

        Args:
            output_data: The output/result of the tool call.
            error_message: Error message if the tool call failed.
            status: Status string (e.g. success, failed, timeout).
        """
        self._record.complete(
            output_data=output_data,
            error_message=error_message,
            status=status,
        )

    @property
    def status(self) -> str:
        """Return the current tool call status."""
        return self._record.status


class Tracer:
    """
    Main tracer class that collects steps, tool calls, and metadata
    and submits the complete trace to the AgentPulse backend.

    Usage:
        with tracer("MyAgent") as t:
            with t.step("Search") as s:
                result = perform_search()
                s.complete(output_data=result)
            with t.tool_call("web_search") as tc:
                result = perform_tool_call()
                tc.complete(output_data=result)
    """

    def __init__(
        self,
        agent_name: str,
        config: Optional[SDKConfig] = None,
        trace_id: Optional[str] = None,
        api_key: Optional[str] = None,
    ):
        self.agent_name = agent_name
        self.config = config or SDKConfig()
        if api_key:
            self.config.api_key = api_key
        self.trace_id = trace_id or _generate_trace_id()
        self._transport: Optional[Transport] = None
        self._steps: List[StepRecord] = []
        self._tool_calls: List[ToolRecord] = []
        self._completed = False
        self._started_at: datetime = _utc_now()
        self._status: str = "completed"
        self._error_message: Optional[str] = None

    def __enter__(self):
        """Enter the context manager - return self for use with 'as t'."""
        self._started_at = _utc_now()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        """Exit the context manager - record failure if raised and submit the trace."""
        if exc_type is not None:
            self._status = "failed"
            self._error_message = str(exc_val)
        self.close()
        # Return None to propagate any exception
        return None

    @property
    def transport(self) -> Transport:
        """Lazy-initialize and return the transport layer."""
        if self._transport is None:
            self._transport = Transport(self.config)
        return self._transport

    def step(self, name: str, step_type: str = "step") -> StepContext:
        """
        Create a new step context for tracking.

        Args:
            name: The name/identifier of this step.
            step_type: The type of step (e.g., "thought", "tool_call", "llm_call").

        Returns:
            A StepContext that can be used as a context manager.
        """
        record = StepRecord(name=name, step_type=step_type)
        self._steps.append(record)
        return StepContext(record, self)

    def tool_call(self, tool_name: str) -> ToolContext:
        """
        Create a new tool call context for tracking.

        Args:
            tool_name: The name of the tool being called.

        Returns:
            A ToolContext that can be used as a context manager.
        """
        record = ToolRecord(tool_name=tool_name)
        self._tool_calls.append(record)
        return ToolContext(record, self)

    def _build_payload(self) -> Dict[str, Any]:
        """
        Build the complete payload dict to send to the backend.

        Returns:
            A dictionary conforming to the backend TraceCreate schema.
        """
        steps_payload = []
        for s in self._steps:
            duration = s.duration_ms
            if duration is None and s.started_at and s.completed_at:
                delta = s.completed_at - s.started_at
                duration = round(delta.total_seconds() * 1000.0, 2)
            steps_payload.append({
                "step_name": s.name,
                "step_type": s.step_type,
                "input_data": s.input_data,
                "output_data": s.output_data,
                "status": s.status,
                "started_at": s.started_at.isoformat() if s.started_at else None,
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
                "duration_ms": duration,
                "error_message": s.error_message,
            })

        tool_calls_payload = []
        for tc in self._tool_calls:
            duration = tc.duration_ms
            if duration is None and tc.started_at and tc.completed_at:
                delta = tc.completed_at - tc.started_at
                duration = round(delta.total_seconds() * 1000.0, 2)
            tool_calls_payload.append({
                "tool_name": tc.tool_name,
                "input_data": tc.input_data,
                "output_data": tc.output_data,
                "status": tc.status,
                "started_at": tc.started_at.isoformat() if tc.started_at else None,
                "completed_at": tc.completed_at.isoformat() if tc.completed_at else None,
                "duration_ms": duration,
                "error_message": tc.error_message,
            })

        completed_at = _utc_now()
        trace_status = self._status
        trace_error = self._error_message
        if trace_status != "failed":
            failed_step = next((s for s in self._steps if (s.status or "").lower() == "failed"), None)
            if failed_step is not None:
                trace_status = "failed"
                trace_error = trace_error or failed_step.error_message

        total_duration_ms = round((completed_at - self._started_at).total_seconds() * 1000.0, 2)
        payload: Dict[str, Any] = {
            "trace_id": self.trace_id,
            "agent_name": self.agent_name,
            "status": trace_status,
            "started_at": self._started_at.isoformat(),
            "completed_at": completed_at.isoformat(),
            "duration_ms": total_duration_ms,
            "error_message": trace_error,
            "steps": steps_payload,
            "tool_calls": tool_calls_payload,
        }
        return payload

    def submit(self) -> None:
        """
        Submit the complete trace to the AgentPulse backend.

        Raises:
            AgentPulseError: If submission fails.
        """
        if self._completed:
            return
        self._completed = True
        payload = self._build_payload()
        try:
            self.transport.send_trace(payload)
        except Exception as exc:
            # Re-raise as SDK-level error but preserve original
            raise AgentPulseError(
                f"Failed to submit trace {self.trace_id}: {exc}"
            ) from exc

    def close(self) -> None:
        """Submit and clean up resources."""
        try:
            self.submit()
        finally:
            if self._transport is not None:
                self._transport.close()
