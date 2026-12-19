"""Tests for Agent Observability traces API."""

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app
from app.schemas.trace import generate_trace_id


@pytest.fixture
async def client():
    """Create test client for each test."""
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


class TestTraceCreation:
    """Tests for creating traces."""

    async def test_create_simple_trace(self, client: AsyncClient):
        """Test creating a trace with minimum required fields."""
        payload = {
            "agent_name": "TestAgent",
            "status": "completed",
            "input_data": {"query": "hello"},
            "output_data": {"response": "hi there"},
        }
        response = await client.post("/api/v1/traces", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["agent_name"] == "TestAgent"
        assert data["trace_id"].startswith("trc_")
        assert data["status"] == "completed"
        assert data["input_data"] == {"query": "hello"}
        assert data["output_data"] == {"response": "hi there"}
        assert "id" in data
        assert "started_at" in data

    async def test_create_trace_with_custom_id(self, client: AsyncClient):
        """Test creating a trace with a client-supplied trace_id."""
        trace_id = "custom_id_123"
        payload = {
            "trace_id": trace_id,
            "agent_name": "CustomIDAgent",
            "status": "completed",
        }
        response = await client.post("/api/v1/traces", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert data["trace_id"] == trace_id
        assert data["agent_name"] == "CustomIDAgent"

    async def test_create_trace_duplicate_id_conflict(self, client: AsyncClient):
        """Test that creating a trace with an existing trace_id returns 409."""
        trace_id = "duplicate_me"
        payload = {"trace_id": trace_id, "agent_name": "Agent1"}
        # First creation
        await client.post("/api/v1/traces", json=payload)
        # Second creation with same ID
        response = await client.post("/api/v1/traces", json=payload)
        assert response.status_code == 409
        assert "already exists" in response.json()["detail"]

    async def test_create_trace_with_steps_and_tools(self, client: AsyncClient):
        """Test creating a trace with nested steps and tool calls."""
        payload = {
            "agent_name": "ComplexAgent",
            "input_data": {"task": "solve math"},
            "steps": [
                {
                    "step_name": "reasoning",
                    "step_type": "thought",
                    "input_data": "I need to add 2+2",
                    "output_data": "Result is 4",
                }
            ],
            "tool_calls": [
                {
                    "tool_name": "calculator",
                    "input_data": {"op": "add", "args": [2, 2]},
                    "output_data": 4,
                    "status": "success",
                }
            ],
        }
        response = await client.post("/api/v1/traces", json=payload)
        assert response.status_code == 201
        data = response.json()
        assert len(data["steps"]) == 1
        assert data["steps"][0]["step_name"] == "reasoning"
        assert len(data["tool_calls"]) == 1
        assert data["tool_calls"][0]["tool_name"] == "calculator"


class TestTraceRetrieval:
    """Tests for retrieving traces."""

    async def test_get_trace_by_id(self, client: AsyncClient):
        """Test getting a specific trace by its trace_id."""
        # Create a trace first
        trace_id = generate_trace_id()
        await client.post(
            "/api/v1/traces", json={"trace_id": trace_id, "agent_name": "FetcherAgent"}
        )

        # Retrieve it
        response = await client.get(f"/api/v1/traces/{trace_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["trace_id"] == trace_id
        assert data["agent_name"] == "FetcherAgent"

    async def test_get_trace_not_found(self, client: AsyncClient):
        """Test that getting a non-existent trace returns 404."""
        response = await client.get("/api/v1/traces/non_existent_id")
        assert response.status_code == 404
        assert "not found" in response.json()["detail"].lower()

    async def test_get_trace_empty_id(self, client: AsyncClient):
        """Test that passing an empty/whitespace trace_id returns 400 or 404."""
        # FastAPI might handle empty string as a 404 on the route itself,
        # but whitespace might reach the handler.
        response = await client.get("/api/v1/traces/%20")
        assert response.status_code in [400, 404]


class TestTracePagination:
    """Tests for trace pagination and filtering."""

    async def test_list_traces_pagination(self, client: AsyncClient):
        """Test listing traces with pagination."""
        # Create multiple traces
        for i in range(5):
            await client.post("/api/v1/traces", json={"agent_name": f"Agent_{i}"})

        # List with small page size
        response = await client.get("/api/v1/traces?page=1&page_size=2")
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert len(data["items"]) == 2
        assert data["page"] == 1
        assert data["page_size"] == 2
        assert data["total"] >= 5
        assert data["total_pages"] >= 3

    async def test_list_traces_filtering(self, client: AsyncClient):
        """Test listing traces with agent_name filter."""
        unique_name = "FilterMeAgent"
        await client.post("/api/v1/traces", json={"agent_name": unique_name})
        await client.post("/api/v1/traces", json={"agent_name": "OtherAgent"})

        response = await client.get(f"/api/v1/traces?agent_name={unique_name}")
        assert response.status_code == 200
        data = response.json()
        # Should return at least 1, and all should match the name
        assert len(data["items"]) >= 1
        for item in data["items"]:
            assert item["agent_name"] == unique_name
