"""AgentPulse Python SDK - Context-aware tracing and observability.

Provides a context manager pattern for automatic trace submission, step/tool
tracking, error handling, and httpx-based HTTP transport communicating with
the AgentPulse FastAPI backend.
"""

from __future__ import annotations

from .client import Client
from .config import SDKConfig
from .exceptions import AgentPulseError, ConfigurationError, TransportError, APIError
from .tracer import Tracer, StepContext, ToolContext

__all__ = [
    "Client",
    "Tracer",
    "StepContext",
    "ToolContext",
    "SDKConfig",
    "AgentPulseError",
    "ConfigurationError",
    "TransportError",
    "APIError",
]
