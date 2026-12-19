"""Context managers for step and tool-call tracking in AgentPulse SDK.

Provides the `with tracer.step(...)` and `with tracer.tool_call(...)` syntax
for clean, automatic start/complete lifecycle management.
"""

from __future__ import annotations

from typing import Any, Optional


class StepContext:
    """
    Context manager for a single step within a trace.

    Automatically records start/complete times and duration.
    Can be used with or without explicit arguments in `.complete()`.
    """

    def __init__(self, record, tracer):
        self._record = record
        self._tracer = tracer

    def __enter__(self):
        """Mark step start and return the context for operations."""
        if hasattr(self._record, 'start'):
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
    """
    Context manager for a single tool call within a trace.

    Automatically records start/complete times and duration.
    """

    def __init__(self, record, tracer):
        self._record = record
        self._tracer = tracer

    def __enter__(self):
        """Mark tool call start and return the context."""
        if hasattr(self._record, 'start'):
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
