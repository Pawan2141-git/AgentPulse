"""Tests for automated client suggestions and per-trace diagnostics."""

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app


@pytest.fixture
async def client():
    """Create async test client."""
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


class TestClientSuggestions:
    """Verify workspace and per-trace suggestion endpoints."""

    async def test_workspace_and_trace_suggestions(self, client: AsyncClient):
        # Register isolated user
        reg = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Insight User",
                    "email": "insight@example.com",
                    "password": "password123",
                },
            )
        ).json()
        headers = {"Authorization": f"Bearer {reg['access_token']}"}

        # Fresh account gets onboarding tip
        empty_res = await client.get("/api/v1/traces/suggestions", headers=headers)
        assert empty_res.status_code == 200
        empty_data = empty_res.json()
        assert empty_data["total_analyzed"] == 0
        assert empty_data["health_score"] == 100
        assert empty_data["suggestions"][0]["category"] == "onboarding"

        # Add a failed trace with a slow tool error
        trace = (
            await client.post(
                "/api/v1/traces",
                headers=headers,
                json={
                    "agent_name": "CheckoutBot",
                    "status": "failed",
                    "duration_ms": 4800,
                    "error_message": "Upstream timeout from payment tool",
                    "tool_calls": [
                        {
                            "tool_name": "charge_card",
                            "status": "error",
                            "duration_ms": 3100,
                            "error_message": "HTTP 504 Gateway Timeout",
                        }
                    ],
                },
            )
        ).json()

        ws_res = await client.get("/api/v1/traces/suggestions", headers=headers)
        assert ws_res.status_code == 200
        ws_data = ws_res.json()
        assert ws_data["total_analyzed"] == 1
        assert ws_data["health_score"] < 60
        categories = {s["category"] for s in ws_data["suggestions"]}
        assert "reliability" in categories
        assert "tooling" in categories

        # Per-trace suggestions endpoint (rules mode for fast deterministic test)
        detail_res = await client.post(
            f"/api/v1/traces/{trace['trace_id']}/suggestions?use_ai=false",
            headers=headers,
        )
        assert detail_res.status_code == 200
        detail_data = detail_res.json()
        assert detail_data["trace_id"] == trace["trace_id"]
        assert detail_data["health_score"] < 60
        assert any("charge_card" in s["title"] for s in detail_data["suggestions"])
