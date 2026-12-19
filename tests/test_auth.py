"""Tests for authentication endpoints (register, login, me, api-key rotation, forgot/reset password)."""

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


class TestAuthentication:
    """Authentication and password recovery tests."""

    async def test_register_login_me_and_rotate_key(self, client: AsyncClient):
        register_payload = {
            "full_name": "Aarav Test",
            "email": "aarav.test@example.com",
            "password": "secretPassword123",
        }
        res = await client.post("/api/v1/auth/register", json=register_payload)
        assert res.status_code == 201
        data = res.json()
        assert data["token_type"] == "bearer"
        assert data["access_token"]
        assert data["user"]["email"] == "aarav.test@example.com"
        assert data["user"]["full_name"] == "Aarav Test"
        assert data["user"]["api_key"].startswith("ap_")
        old_api_key = data["user"]["api_key"]
        token = data["access_token"]

        # Duplicate email should fail with 409
        dup_res = await client.post("/api/v1/auth/register", json=register_payload)
        assert dup_res.status_code == 409

        # Login with wrong password should fail with 401
        bad_login = await client.post(
            "/api/v1/auth/login",
            json={"email": "aarav.test@example.com", "password": "wrongPassword"},
        )
        assert bad_login.status_code == 401

        # Login with valid password should succeed
        login_res = await client.post(
            "/api/v1/auth/login",
            json={"email": "aarav.test@example.com", "password": "secretPassword123"},
        )
        assert login_res.status_code == 200
        assert login_res.json()["user"]["email"] == "aarav.test@example.com"

        # /me without token should fail with 401
        unauth_me = await client.get("/api/v1/auth/me")
        assert unauth_me.status_code == 401

        # /me with bearer token should return user profile
        me_res = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200
        assert me_res.json()["email"] == "aarav.test@example.com"

        # Rotate API key
        rotate_res = await client.post(
            "/api/v1/auth/api-key/rotate",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert rotate_res.status_code == 200
        new_api_key = rotate_res.json()["api_key"]
        assert new_api_key.startswith("ap_")
        assert new_api_key != old_api_key

    async def test_forgot_and_reset_password(self, client: AsyncClient):
        await client.post(
            "/api/v1/auth/register",
            json={
                "full_name": "Reset User",
                "email": "reset.user@example.com",
                "password": "initialPass99",
            },
        )

        # Request reset code
        forgot_res = await client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "reset.user@example.com"},
        )
        assert forgot_res.status_code == 200
        forgot_data = forgot_res.json()
        assert forgot_data["ok"] is True
        code = forgot_data["dev_reset_code"]
        assert code is not None and len(code) == 6

        # Wrong reset code should return 400
        bad_reset = await client.post(
            "/api/v1/auth/reset-password",
            json={
                "email": "reset.user@example.com",
                "reset_code": "000000",
                "new_password": "newStrongPassword1",
            },
        )
        assert bad_reset.status_code == 400

        # Valid reset code should update password
        good_reset = await client.post(
            "/api/v1/auth/reset-password",
            json={
                "email": "reset.user@example.com",
                "reset_code": code,
                "new_password": "newStrongPassword1",
            },
        )
        assert good_reset.status_code == 200
        assert good_reset.json()["ok"] is True

        # Old password must no longer work
        old_login = await client.post(
            "/api/v1/auth/login",
            json={"email": "reset.user@example.com", "password": "initialPass99"},
        )
        assert old_login.status_code == 401

        # New password must work
        new_login = await client.post(
            "/api/v1/auth/login",
            json={"email": "reset.user@example.com", "password": "newStrongPassword1"},
        )
        assert new_login.status_code == 200

    async def test_new_user_sees_zero_old_traces(self, client: AsyncClient):
        # 1. Create an unowned/legacy trace first
        legacy_res = await client.post(
            "/api/v1/traces",
            json={"agent_name": "LegacyAgent", "status": "completed", "duration_ms": 120},
        )
        assert legacy_res.status_code == 201
        legacy_trace_id = legacy_res.json()["trace_id"]

        # 2. Register User A and create a trace for User A
        user_a = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "User Alpha",
                    "email": "alpha@example.com",
                    "password": "password123",
                },
            )
        ).json()
        headers_a = {"Authorization": f"Bearer {user_a['access_token']}"}
        trace_a = (
            await client.post(
                "/api/v1/traces",
                headers=headers_a,
                json={"agent_name": "AlphaAgent", "status": "completed", "duration_ms": 200},
            )
        ).json()

        # 3. Register User B — must see 0 traces, 0 stats, and 404 on others' traces
        user_b = (
            await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "User Beta",
                    "email": "beta@example.com",
                    "password": "password123",
                },
            )
        ).json()
        headers_b = {"Authorization": f"Bearer {user_b['access_token']}"}

        list_b = await client.get("/api/v1/traces", headers=headers_b)
        assert list_b.status_code == 200
        assert list_b.json()["total"] == 0
        assert list_b.json()["items"] == []

        stats_b = await client.get("/api/v1/traces/stats", headers=headers_b)
        assert stats_b.status_code == 200
        assert stats_b.json()["total_traces"] == 0
        assert stats_b.json()["total_steps"] == 0
        assert stats_b.json()["total_tool_calls"] == 0

        assert (await client.get(f"/api/v1/traces/{legacy_trace_id}", headers=headers_b)).status_code == 404
        assert (await client.get(f"/api/v1/traces/{trace_a['trace_id']}", headers=headers_b)).status_code == 404

        # 4. User B creates their own trace via X-API-Key and sees only 1
        await client.post(
            "/api/v1/traces",
            headers={"X-API-Key": user_b["user"]["api_key"]},
            json={"agent_name": "BetaAgent", "status": "completed", "duration_ms": 95},
        )
        list_b_after = await client.get("/api/v1/traces", headers=headers_b)
        assert list_b_after.json()["total"] == 1
        assert list_b_after.json()["items"][0]["agent_name"] == "BetaAgent"

        list_a_after = await client.get("/api/v1/traces", headers=headers_a)
        assert list_a_after.json()["total"] == 1
        assert list_a_after.json()["items"][0]["agent_name"] == "AlphaAgent"
