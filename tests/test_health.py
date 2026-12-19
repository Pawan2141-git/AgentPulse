"""Tests for health endpoints."""

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app


@pytest.fixture
async def client():
    """Create test client."""
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


class TestRootEndpoint:
    """Tests for the root endpoint."""

    async def test_root_endpoint(self, client: AsyncClient):
        """Test root endpoint returns correct response."""
        response = await client.get("/")
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "AgentPulse"
        assert data["description"] == "AI Agent Observability and Evaluation Platform"
        assert data["version"] == "0.1.0"
        assert data["status"] == "running"


class TestHealthEndpoint:
    """Tests for the health endpoint."""

    async def test_health_endpoint(self, client: AsyncClient):
        """Test basic health endpoint."""
        response = await client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "agentpulse"

    async def test_versioned_health_endpoint(self, client: AsyncClient):
        """Test versioned health endpoint."""
        response = await client.get("/api/v1/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "agentpulse"

    async def test_db_health_endpoint(self, client: AsyncClient):
        """Test database health endpoint."""
        response = await client.get("/api/v1/health/db")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert "service" in data
        assert "database" in data
        assert data["service"] == "agentpulse"
        assert data["database"] in ["connected", "disconnected"]


class TestApiDocumentation:
    """Tests for API documentation availability."""

    async def test_docs_endpoint(self, client: AsyncClient):
        """Test Swagger docs endpoint is accessible."""
        response = await client.get("/docs")
        assert response.status_code == 200
        assert "text/html" in response.headers.get("content-type", "")

    async def test_redoc_endpoint(self, client: AsyncClient):
        """Test ReDoc endpoint is accessible."""
        response = await client.get("/redoc")
        assert response.status_code == 200
        assert "text/html" in response.headers.get("content-type", "")

    async def test_openapi_json(self, client: AsyncClient):
        """Test OpenAPI JSON endpoint."""
        response = await client.get("/api/v1/openapi.json")
        assert response.status_code == 200
        data = response.json()
        assert "openapi" in data
        assert data["info"]["title"] == "AgentPulse"
        assert data["info"]["version"] == "0.1.0"
