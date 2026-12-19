"""HTTP transport for AgentPulse SDK.

Handles all communication with the AgentPulse backend via HTTPX.
"""

from __future__ import annotations

from typing import Any, Dict, Optional

import httpx

from .config import SDKConfig
from .exceptions import APIError, TransportError


class Transport:
    """
    Low-level HTTP transport for the AgentPulse SDK.

    Sends trace payloads to the backend REST API using httpx.
    """

    def __init__(self, config: SDKConfig):
        self.config = config
        self._client: Optional[httpx.Client] = None

    @property
    def client(self) -> httpx.Client:
        """Lazily create and return the httpx client."""
        if self._client is None:
            headers = {"Content-Type": "application/json"}
            if self.config.api_key:
                headers["X-API-Key"] = self.config.api_key
            self._client = httpx.Client(
                timeout=self.config.timeout,
                headers=headers,
                trust_env=False,
            )
        return self._client

    def send_trace(self, payload: Dict[str, Any]) -> None:
        """
        Send a completed trace to the AgentPulse backend.

        Args:
            payload: The full trace payload conforming to the backend schema.

        Raises:
            TransportError: If the network request fails.
            APIError: If the API returns a non-2xx status code.
        """
        url = f"{self.config.base_url}/traces"
        try:
            response = self.client.post(url, json=payload)
            response.raise_for_status()
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            body = (exc.response.text or "").strip()
            message = f"API error: {status} {exc.response.reason_phrase}"
            if body:
                message = f"{message} - {body}"
            raise APIError(
                message=message,
                status_code=status,
                detail=body or None,
            ) from exc
        except httpx.RequestError as exc:
            raise TransportError(f"Network error sending trace: {exc}") from exc

    def close(self) -> None:
        """Close the underlying httpx client."""
        if self._client is not None:
            self._client.close()
            self._client = None
