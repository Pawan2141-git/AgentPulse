"""Tests for AgentPulse SDK transport layer."""

from __future__ import annotations

import httpx
import pytest

from agentpulse.config import SDKConfig
from agentpulse.transport import Transport
from agentpulse.exceptions import APIError, TransportError


class TestTransport:
    """Transport unit tests (no network required)."""

    def test_config_defaults(self):
        """Test SDKConfig has sensible defaults."""
        config = SDKConfig()
        assert config.api_url == "http://127.0.0.1:8000"
        assert config.timeout == 10.0
        assert config.api_prefix == "/api/v1"
        assert config.base_url == "http://127.0.0.1:8000/api/v1"

    def test_transport_creation(self):
        """Test Transport can be created with config."""
        config = SDKConfig(api_url="http://test:8000")
        transport = Transport(config)
        assert transport is not None

    def test_transport_client_lazy_init(self):
        """Test httpx client is lazily initialized."""
        config = SDKConfig()
        transport = Transport(config)
        # Client should not be created yet
        assert transport._client is None
        # Accessing client property should initialize it
        client = transport.client
        assert client is not None

    def test_send_trace_success(self, mocker):
        """Test that successful POST does not raise."""
        config = SDKConfig(api_url="http://test:8000")
        transport = Transport(config)

        mock_response = mocker.MagicMock()
        mock_response.raise_for_status.return_value = None
        mock_response.status_code = 200

        mocker.patch.object(transport.client, "post", return_value=mock_response)

        payload = {"trace_id": "trc_test123", "agent_name": "TestAgent", "status": "completed"}
        transport.send_trace(payload)

        transport.client.post.assert_called_once()

    def test_send_trace_api_error_404(self, mocker):
        """Test that HTTP 404 raises APIError."""
        config = SDKConfig(api_url="http://test:8000")
        transport = Transport(config)

        mock_response = mocker.MagicMock()
        mock_response.status_code = 404
        mock_response.text = "Not Found"
        exc = httpx.HTTPStatusError(
            "4 Not Found",
            response=mock_response,
            request=mocker.MagicMock(),
        )
        mock_response.raise_for_status.side_effect = exc

        mocker.patch.object(transport.client, "post", return_value=mock_response)

        with pytest.raises(APIError) as exc_info:
            transport.send_trace({"trace_id": "trc_test"})

        assert exc_info.value.status_code == 404
        assert "404" in str(exc_info.value)
        assert exc_info.value.detail == "Not Found"

    def test_send_trace_network_error(self, mocker):
        """Test that network errors raise TransportError."""
        config = SDKConfig(api_url="http://invalid:8000")
        transport = Transport(config)

        mocker.patch.object(transport.client, "post",
                            side_effect=httpx.RequestError("Connection refused", request=mocker.MagicMock()))

        with pytest.raises(TransportError):
            transport.send_trace({"trace_id": "trc_test"})

    def test_send_trace_url(self, mocker):
        """Test that the correct URL is constructed."""
        config = SDKConfig(api_url="http://myhost:9000", api_prefix="/api/v2")
        transport = Transport(config)

        mock_response = mocker.MagicMock()
        mock_response.raise_for_status.return_value = None
        mock_response.status_code = 200

        mocker.patch.object(transport.client, "post", return_value=mock_response)

        transport.send_trace({"trace_id": "trc_test"})

        # Verify the URL contains the base_url + /traces
        call_args = transport.client.post.call_args
        url = call_args[0][0]
        assert "myhost:9000/api/v2/traces" in url or url.endswith("/api/v2/traces")
