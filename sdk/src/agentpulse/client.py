"""High-level client for the AgentPulse SDK.

Provides a `Client` class as a convenient alias for `Tracer`,
the main entry point for sending traces to the AgentPulse backend.

`Client` supports the same context manager pattern for automatic
trace submission as `Tracer`.

Usage:

    from agentpulse import Client

    with Client(agent_name="MyAgent") as client:
        with client.step("Analyze") as step:
            step.complete(output_data={"intent": "research"})
        with client.tool_call("web_search") as tool:
            tool.complete(output_data={"results": 5})
    # Trace is automatically submitted on exit.
"""

from __future__ import annotations

from typing import Optional

from .config import SDKConfig
from .tracer import Tracer


class Client(Tracer):
    """High-level client for the AgentPulse backend.

    `Client` is a thin subclass of `Tracer` and supports the same
    context manager pattern for automatic trace submission.

    Args:
        agent_name: Name of the agent being traced.
        config: Optional SDK configuration (API URL, timeout, prefix).
        trace_id: Optional client-provided trace ID. Auto-generated if omitted.
    """

    def __init__(
        self,
        agent_name: str,
        config: Optional[SDKConfig] = None,
        trace_id: Optional[str] = None,
    ):
        super().__init__(
            agent_name=agent_name,
            config=config,
            trace_id=trace_id,
        )
