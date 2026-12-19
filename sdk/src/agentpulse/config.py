"""Configuration for AgentPulse SDK."""

import os
from typing import Optional
from dataclasses import dataclass, field


@dataclass
class SDKConfig:
    """Configuration settings for the AgentPulse SDK."""

    api_url: str = field(default_factory=lambda: os.environ.get("AGENTPULSE_API_URL", "http://127.0.0.1:8000"))
    api_key: Optional[str] = field(default_factory=lambda: os.environ.get("AGENTPULSE_API_KEY"))
    timeout: float = 10.0
    api_prefix: str = "/api/v1"

    @property
    def base_url(self) -> str:
        """Construct the base API URL."""
        return f"{self.api_url.rstrip('/')}{self.api_prefix}"
