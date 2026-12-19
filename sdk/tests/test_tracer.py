"""Tests for AgentPulse SDK tracer and context managers."""

from __future__ import annotations

import pytest

from agentpulse.config import SDKConfig
from agentpulse.tracer import Tracer, StepRecord, ToolRecord, _generate_trace_id, StepContext, ToolContext


class TestTracer:
    """Tracer unit tests."""

    def test_trace_id_generation(self):
        """Test trace IDs are generated with the correct format."""
        tid1 = _generate_trace_id()
        tid2 = _generate_trace_id()
        assert tid1.startswith("trc_")
        assert len(tid1) == 20  # "trc_" + 16 hex chars
        assert tid1 != tid2  # Should be unique

    def test_tracer_initialization(self):
        """Test tracer can be created with agent name."""
        tracer = Tracer(agent_name="TestAgent")
        assert tracer.agent_name == "TestAgent"
        assert tracer.trace_id.startswith("trc_")
        assert tracer._steps == []
        assert tracer._tool_calls == []

    def test_tracer_with_config(self):
        """Test tracer can be created with custom config."""
        config = SDKConfig(api_url="http://custom:9000")
        tracer = Tracer(agent_name="TestAgent", config=config)
        assert tracer.config.api_url == "http://custom:9000"

    def test_tracer_step_context_manager(self):
        """Test step context manager auto-completes on exit."""
        tracer = Tracer(agent_name="TestAgent")

        with tracer.step("Search") as step:
            assert step.status == "running" or step.status == "completed"
            # Step should be in the _steps list
            assert len(tracer._steps) == 1
            assert tracer._steps[0].name == "Search"

        # After exit, step should be completed
        assert tracer._steps[0].status == "completed"

    def test_tracer_step_with_output(self):
        """Test step context manager with output_data."""
        tracer = Tracer(agent_name="TestAgent")

        with tracer.step("Search") as step:
            step.complete(output_data={"results": 5})

        assert tracer._steps[0].output_data == {"results": 5}
        assert tracer._steps[0].status == "completed"

    def test_tracer_step_with_error(self):
        """Test step context manager records errors."""
        tracer = Tracer(agent_name="TestAgent")

        with pytest.raises(ValueError, match="test error"):
            with tracer.step("Failing Step"):
                raise ValueError("test error")  # Exception inside with-block

        # Step is still marked failed even though the exception propagated
        assert tracer._steps[0].status == "failed"
        assert "test error" in tracer._steps[0].error_message

    def test_tracer_tool_call_context_manager(self):
        """Test tool call context manager."""
        tracer = Tracer(agent_name="TestAgent")

        with tracer.tool_call("web_search") as tool:
            assert len(tracer._tool_calls) == 1
            assert tracer._tool_calls[0].tool_name == "web_search"

        assert tracer._tool_calls[0].status == "success"

    def test_tracer_tool_call_with_error(self):
        """Test tool call context manager records errors."""
        tracer = Tracer(agent_name="TestAgent")

        with pytest.raises(RuntimeError, match="tool failed"):
            with tracer.tool_call("web_search"):
                raise RuntimeError("tool failed")  # Exception inside with-block

        # Tool call is still marked failed even though the exception propagated
        assert tracer._tool_calls[0].status == "failed"
        assert "tool failed" in tracer._tool_calls[0].error_message

    def test_tracer_submit(self, mocker):
        """Test that submit calls transport send_trace."""
        import httpx
        tracer = Tracer(agent_name="TestAgent")

        mock_transport = mocker.MagicMock()
        tracer._transport = mock_transport

        with tracer:
            pass  # On exit, should submit

        mock_transport.send_trace.assert_called_once()

    def test_tracer_close(self, mocker):
        """Test that close submits and closes transport."""
        tracer = Tracer(agent_name="TestAgent")

        mock_transport = mocker.MagicMock()
        tracer._transport = mock_transport

        tracer.close()

        mock_transport.send_trace.assert_called_once()
        mock_transport.close.assert_called_once()

    def test_tracer_double_submit_idempotent(self, mocker):
        """Test that submitting twice is idempotent."""
        tracer = Tracer(agent_name="TestAgent")

        mock_transport = mocker.MagicMock()
        tracer._transport = mock_transport

        with tracer:
            pass

        # Second close should be idempotent
        tracer.close()
        # send_trace should only have been called once
        assert mock_transport.send_trace.call_count == 1

    def test_tracer_step_record_lifecycle(self):
        """Test StepRecord start/complete lifecycle."""
        record = StepRecord(name="Test Step", step_type="custom")

        assert record.started_at is None
        record.start()
        assert record.started_at is not None

        record.complete(output_data={"result": "ok"})
        assert record.status == "completed"
        assert record.output_data == {"result": "ok"}
        assert record.duration_ms is not None
        # duration_ms could be 0.0 if start/completed very fast, so just check it's set

    def test_tool_record_lifecycle(self):
        """Test ToolRecord start/complete lifecycle."""
        record = ToolRecord(tool_name="test_tool")

        assert record.status == "success"
        record.start()
        assert record.started_at is not None

        record.complete(output_data={"result": "ok"})
        assert record.status == "success"
        assert record.output_data == {"result": "ok"}
        assert record.duration_ms is not None

    def test_tracer_utc_timestamps(self):
        """Test that all timestamps are UTC-aware."""
        tracer = Tracer(agent_name="TestAgent")

        with tracer.step("Step") as step:
            pass

        # Check started_at and completed_at have timezone info
        assert tracer._steps[0].started_at.tzinfo is not None
        assert tracer._steps[0].completed_at.tzinfo is not None


class TestStepRecord:
    """StepRecord standalone tests."""

    def test_step_record_creation(self):
        """Test basic StepRecord creation."""
        record = StepRecord(name="Test", step_type="thought")
        assert record.name == "Test"
        assert record.step_type == "thought"
        assert record.status == "completed"

    def test_step_record_with_input_output(self):
        """Test StepRecord with input and output data."""
        record = StepRecord(
            name="Search",
            step_type="retrieval",
            input_data={"query": "test"},
            output_data={"results": 5},
        )
        assert record.input_data == {"query": "test"}
        assert record.output_data == {"results": 5}

    def test_step_record_defaults(self):
        """Test StepRecord default values."""
        record = StepRecord(name="Default Step")
        assert record.step_type == "step"
        assert record.input_data is None
        assert record.output_data is None
        assert record.error_message is None
        assert record.status == "completed"

    def test_step_record_manual_complete(self):
        """Test manually completing a StepRecord."""
        record = StepRecord(name="Manual Step")
        record.start()
        record.complete(error_message="something went wrong", status="failed")
        assert record.status == "failed"
        assert record.error_message == "something went wrong"
        assert record.duration_ms is not None

    def test_step_record_no_start_no_duration(self):
        """Test that completing without start sets duration to None."""
        record = StepRecord(name="No Start Step")
        record.complete()
        assert record.duration_ms is None


class TestToolRecord:
    """ToolRecord standalone tests."""

    def test_tool_record_creation(self):
        """Test basic ToolRecord creation."""
        record = ToolRecord(tool_name="web_search")
        assert record.tool_name == "web_search"
        assert record.status == "success"

    def test_tool_record_with_data(self):
        """Test ToolRecord with input and output data."""
        record = ToolRecord(tool_name="calculator")
        record.input_data = {"expression": "2+2"}
        record.output_data = {"result": 4}
        assert record.input_data == {"expression": "2+2"}
        assert record.output_data == {"result": 4}

    def test_tool_record_defaults(self):
        """Test ToolRecord default values."""
        record = ToolRecord(tool_name="test")
        assert record.input_data is None
        assert record.output_data is None
        assert record.error_message is None
        assert record.status == "success"

    def test_tool_record_manual_complete(self):
        """Test manually completing a ToolRecord."""
        record = ToolRecord(tool_name="api_call")
        record.start()
        record.complete(error_message="timeout", status="failed")
        assert record.status == "failed"
        assert record.error_message == "timeout"

    def test_tool_record_no_start_no_duration(self):
        """Test that completing ToolRecord without start sets duration to None."""
        record = ToolRecord(tool_name="no_start")
        record.complete()
        assert record.duration_ms is None


class TestStepContext:
    """Test StepContext directly."""

    def test_step_context_basic(self):
        """Test StepContext can be created and used."""
        tracer = Tracer(agent_name="Test")
        record = StepRecord(name="Test Step")
        ctx = StepContext(record, tracer)

        with ctx:
            assert ctx.status == "running" or ctx.status == "completed"

        assert record.status == "completed"

    def test_step_context_manual_complete(self):
        """Test manually completing StepContext."""
        tracer = Tracer(agent_name="Test")
        record = StepRecord(name="Manual Step")
        ctx = StepContext(record, tracer)

        ctx.complete(output_data={"done": True})
        assert record.output_data == {"done": True}
        assert record.status == "completed"

    def test_step_context_with_error(self):
        """Test StepContext records exceptions."""
        tracer = Tracer(agent_name="Test")
        record = StepRecord(name="Error Step")

        try:
            with tracer.step("Failing Step"):
                raise ValueError("test error")
        except ValueError:
            pass

        assert tracer._steps[0].status == "failed"
        assert "test error" in tracer._steps[0].error_message


class TestToolContext:
    """Test ToolContext directly."""

    def test_tool_context_basic(self):
        """Test ToolContext can be created and used."""
        tracer = Tracer(agent_name="Test")
        record = ToolRecord(tool_name="test_tool")
        ctx = ToolContext(record, tracer)

        with ctx:
            assert ctx.status == "running" or ctx.status == "success"

        assert record.status == "success"

    def test_tool_context_manual_complete(self):
        """Test manually completing ToolContext."""
        tracer = Tracer(agent_name="Test")
        record = ToolRecord(tool_name="Manual Tool")
        ctx = ToolContext(record, tracer)

        ctx.complete(output_data={"result": "ok"})
        assert record.output_data == {"result": "ok"}
        assert record.status == "success"

    def test_tool_context_with_error(self):
        """Test ToolContext records exceptions."""
        tracer = Tracer(agent_name="Test")

        try:
            with tracer.tool_call("test_tool"):
                raise RuntimeError("tool failed")
        except RuntimeError:
            pass

        assert tracer._tool_calls[0].status == "failed"
        assert "tool failed" in tracer._tool_calls[0].error_message
