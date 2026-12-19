"""Tests for AgentPulse SDK client / top-level usage."""

from __future__ import annotations

import pytest
from unittest.mock import MagicMock

from agentpulse import Tracer, StepContext, ToolContext
from agentpulse.config import SDKConfig


class TestClientImport:
    """Test that the public API exports work correctly."""

    def test_tracer_importable(self):
        """Test Tracer can be imported from agentpulse."""
        from agentpulse import Tracer
        assert Tracer is not None

    def test_sdkconfig_importable(self):
        """Test SDKConfig can be imported from agentpulse."""
        from agentpulse import SDKConfig
        assert SDKConfig is not None

    def test_exceptions_importable(self):
        """Test SDK exceptions can be imported from agentpulse."""
        from agentpulse import AgentPulseError, ConfigurationError, TransportError, APIError
        assert AgentPulseError is not None


class TestTopLevelContextManagers:
    """Test that StepContext and ToolContext are available at package level."""

    def test_step_context_available(self):
        """Test StepContext can be used from agentpulse package."""
        from agentpulse import StepContext
        assert StepContext is not None

    def test_tool_context_available(self):
        """Test ToolContext can be used from agentpulse package."""
        from agentpulse import ToolContext
        assert ToolContext is not None


class TestTracerIntegration:
    """Integration-style tests for Tracer with context managers."""

    def test_full_trace_with_step_and_tool(self):
        """Test creating a complete trace with steps and tool calls."""
        tracer = Tracer(agent_name="ResearchAgent")

        with tracer.step("Search") as step:
            step.complete(output_data={"results": 10})

        with tracer.tool_call("web_search") as tool:
            tool.complete(output_data={"title": "Results"})

        assert len(tracer._steps) == 1
        assert len(tracer._tool_calls) == 1
        assert tracer._steps[0].output_data == {"results": 10}
        assert tracer._tool_calls[0].output_data == {"title": "Results"}

    def test_trace_auto_submit_on_exit(self, mocker):
        """Test that trace auto-submits when exiting the with block."""
        tracer = Tracer(agent_name="TestAgent")
        mock_transport = mocker.MagicMock()
        tracer._transport = mock_transport

        with tracer:
            with tracer.step("Step 1") as s:
                s.complete(output_data={"done": True})
            with tracer.tool_call("tool1") as t:
                t.complete(output_data={"result": "ok"})

        # After the with block exits, trace should have been submitted
        assert tracer._completed is True
        mock_transport.send_trace.assert_called_once()
        # Payload contains both the step and the tool call
        payload = mock_transport.send_trace.call_args[0][0]
        assert len(payload["steps"]) == 1
        assert len(payload["tool_calls"]) == 1
        assert payload["steps"][0]["status"] == "completed"
        assert payload["tool_calls"][0]["status"] == "success"

    def test_trace_with_exception_submits_with_error(self, mocker):
        """Test that trace submits with error info when exception occurs."""
        tracer = Tracer(agent_name="TestAgent")
        mock_transport = mocker.MagicMock()
        tracer._transport = mock_transport

        with pytest.raises(ValueError, match="something broke"):
            with tracer:
                with tracer.step("Failing Step"):
                    raise ValueError("something broke")  # Exception inside with-block

        # Step status and exception message are recorded before submission
        assert tracer._steps[0].status == "failed"
        assert "something broke" in tracer._steps[0].error_message
        # The failed step is included in the submitted payload
        assert tracer._completed is True
        mock_transport.send_trace.assert_called_once()
        payload = mock_transport.send_trace.call_args[0][0]
        assert payload["steps"][0]["status"] == "failed"
        assert "something broke" in payload["steps"][0]["error_message"]

    def test_manual_complete_outside_context(self):
        """Test completing steps/tool calls manually outside context manager."""
        tracer = Tracer(agent_name="TestAgent")

        # Manual step completion
        step = tracer.step("Manual Step")
        step.complete(output_data={"manual": True})

        # Another step via context manager
        with tracer.step("Context Step") as s:
            s.complete(output_data={"from": "context"})

        assert tracer._steps[0].output_data == {"manual": True}
        assert tracer._steps[1].output_data == {"from": "context"}

    def test_tracer_config_usage(self):
        """Test tracer uses config for transport."""
        config = SDKConfig(api_url="http://custom:8080")
        tracer = Tracer(agent_name="TestAgent", config=config)

        assert tracer.config.api_url == "http://custom:8080"
        # Transport should be lazily initialized
        assert tracer._transport is None

        # Accessing transport property should init it
        transport = tracer.transport
        assert transport is not None