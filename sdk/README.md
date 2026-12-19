# AgentPulse Python SDK

The official Python SDK for [AgentPulse](https://github.com/Pawan2141-git/AgentPulse) — an AI Agent Observability and Evaluation Platform.

This SDK lets you instrument your AI agents with traces, steps, and tool calls, and send them to the AgentPulse backend for monitoring, debugging, and evaluation.

## Installation

```bash
pip install agentpulse
```

Or install from source:

```bash
cd sdk
pip install -e .
```

## Quick Start

```python
from agentpulse import Tracer

# Create a tracer for your agent
with Tracer(agent_name="ResearchAgent") as tracer:
    # Track a reasoning step
    with tracer.step("Analyze query") as step:
        result = analyze_user_query()
        step.complete(output_data={"intent": "research"})

    # Track a tool call
    with tracer.tool_call("web_search") as tool:
        result = web_search("AgentPulse SDK")
        tool.complete(output_data={"results": 10})

    # The trace is automatically submitted when exiting the `with` block
```

## Core API

### `Tracer`

The main entry point. Collects trace data, steps, and tool calls, then submits them to the AgentPulse backend.

```python
from agentpulse import Tracer, SDKConfig

config = SDKConfig(api_url="http://localhost:8000", timeout=15.0)
tracer = Tracer(agent_name="MyAgent", config=config)

# Use as a context manager (auto-submits on exit)
with tracer:
    with tracer.step("Step 1") as step:
        step.complete(output_data={"ok": True})
    with tracer.tool_call("search") as tool:
        tool.complete(output_data={"query": "test"})
```

Or submit manually:

```python
tracer = Tracer(agent_name="MyAgent")
with tracer.step("Step 1") as step:
    step.complete(output_data={"ok": True})
tracer.submit()   # sends the trace to the backend
tracer.close()    # submits and cleans up the HTTP client
```

### `tracer.step(name, step_type="step")`

Returns a `StepContext` for tracking a single execution step.

```python
with tracer.step("Reasoning", step_type="thought") as step:
    thought = reason_about(question)
    step.complete(output_data={"thought": thought})
```

### `tracer.tool_call(tool_name)`

Returns a `ToolContext` for tracking a tool invocation.

```python
with tracer.tool_call("web_search") as tool:
    result = search(web_query)
    tool.complete(output_data={"result": result})
```

### Error Handling

If an exception occurs inside a step or tool call context, the SDK automatically records it as failed before the exception propagates:

```python
try:
    with tracer.step("Failing Step"):
        raise ValueError("something broke")
except ValueError:
    pass  # Exception propagated; step was already marked as "failed"
```

The trace is still submitted on exit, including the error information.

### Exceptions

- `AgentPulseError` — base exception for all SDK errors
- `ConfigurationError` — SDK is misconfigured
- `TransportError` — network error communicating with the backend
- `APIError` — API returned a non-2xx status code (includes `status_code` and `detail`)

## Configuration

`SDKConfig` controls how the SDK connects to the backend:

| Field | Default | Description |
|-------|---------|-------------|
| `api_url` | `http://127.0.0.1:8000` | Base URL of the AgentPulse backend |
| `timeout` | `10.0` | HTTP request timeout in seconds |
| `api_prefix` | `/api/v1` | API path prefix |

## Running the Example

Start the AgentPulse backend on port 8000, then run:

```bash
python examples/basic_agent.py
```

## Testing

```bash
# From the sdk/ directory
pytest
```

## License

MIT
