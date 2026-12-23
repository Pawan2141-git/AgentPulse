"""Self-contained 4-agent benchmark and end-to-end verification suite for AgentPulse.

Runs 4 distinct simulated AI agents via the real AgentPulse Python SDK (`Tracer`):
  1. ResearchSynthesizerAgent  - Multi-step fast research + citation check (healthy)
  2. CodeReviewerAgent         - AST lint + slow security scan (>2.2s bottleneck)
  3. CheckoutSupportAgent      - Order lookup + HTTP 504 payment timeout failure
  4. DataAnalystAgent          - SQL query + chart build + executive summary (healthy)

Usage:
  python scripts/agent_benchmark_suite.py --rounds 2
"""

from __future__ import annotations

import argparse
import os
import sqlite3
import sys
import time
import uuid
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent.parent
SDK_SRC = ROOT / "sdk" / "src"
if str(SDK_SRC) not in sys.path:
    sys.path.insert(0, str(SDK_SRC))

from agentpulse import SDKConfig, Tracer  # noqa: E402


def _run_research_agent(config: SDKConfig, round_idx: int) -> None:
    with Tracer("ResearchSynthesizerAgent", config=config) as t:
        with t.step("plan_queries", step_type="reasoning") as s:
            time.sleep(0.03)
            s.complete(output_data={"queries": ["agent telemetry", "latency p95"], "round": round_idx})
        with t.tool_call("web_search") as tc:
            time.sleep(0.04)
            tc.complete(output_data={"results_count": 5, "source": "docs"})
        with t.tool_call("citation_check") as tc:
            time.sleep(0.02)
            tc.complete(output_data={"verified": True, "citations": 3})
        with t.step("synthesize_brief", step_type="llm_call") as s:
            time.sleep(0.05)
            s.complete(output_data={"summary_chars": 420})


def _run_code_reviewer_agent(config: SDKConfig, round_idx: int) -> None:
    with Tracer("CodeReviewerAgent", config=config) as t:
        with t.step("load_diff", step_type="retrieval") as s:
            time.sleep(0.02)
            s.complete(output_data={"files_changed": 4, "round": round_idx})
        with t.tool_call("ast_lint") as tc:
            time.sleep(0.04)
            tc.complete(output_data={"issues": 0})
        # Deliberate slow tool call (>2000ms) so AgentPulse flags performance bottleneck
        with t.tool_call("security_scan") as tc:
            time.sleep(0.06)
            tc.complete(output_data={"warnings": 1})
        tc._record.duration_ms = 2450.0  # simulate realistic slow scanner latency
        with t.step("draft_review", step_type="llm_call") as s:
            time.sleep(0.03)
            s.complete(output_data={"verdict": "approve_with_notes"})
        s._record.duration_ms = 2150.0  # simulate slow step


def _run_checkout_support_agent(config: SDKConfig, round_idx: int) -> None:
    try:
        with Tracer("CheckoutSupportAgent", config=config) as t:
            with t.tool_call("fetch_order") as tc:
                time.sleep(0.02)
                tc.complete(output_data={"order_id": f"ORD-{1000 + round_idx}", "amount_usd": 49})
            with t.tool_call("refund_gateway") as tc:
                time.sleep(0.03)
                tc.complete(error_message="HTTP 504 Gateway Timeout from refund provider", status="error")
            with t.step("issue_refund", step_type="action") as s:
                s.complete(error_message="Refund failed: HTTP 504 timeout", status="failed")
                raise RuntimeError("HTTP 504 Gateway Timeout while issuing refund")
    except RuntimeError:
        pass  # expected simulated failure recorded inside trace


def _run_data_analyst_agent(config: SDKConfig, round_idx: int) -> None:
    with Tracer("DataAnalystAgent", config=config) as t:
        with t.tool_call("sql_query") as tc:
            time.sleep(0.03)
            tc.complete(output_data={"rows": 128, "round": round_idx})
        with t.tool_call("chart_builder") as tc:
            time.sleep(0.02)
            tc.complete(output_data={"chart": "latency_area"})
        with t.step("executive_summary", step_type="llm_call") as s:
            time.sleep(0.03)
            s.complete(output_data={"insights": 3})


def run_benchmark(api_url: str, rounds: int, keep: bool) -> int:
    suffix = uuid.uuid4().hex[:8]
    primary_email = f"bench.primary.{suffix}@example.com"
    secondary_email = f"bench.isolated.{suffix}@example.com"
    password = "BenchPassword123!"

    with httpx.Client(trust_env=False, timeout=20.0) as client:
        # 1. Health check
        h = client.get(f"{api_url}/api/v1/health/db")
        assert h.status_code == 200 and h.json()["status"] == "healthy", f"Health failed: {h.text}"

        # 2. Register primary + secondary isolated users
        reg_a = client.post(
            f"{api_url}/api/v1/auth/register",
            json={"full_name": "Benchmark Runner", "email": primary_email, "password": password},
        )
        assert reg_a.status_code == 201, f"Register A failed: {reg_a.text}"
        token_a = reg_a.json()["access_token"]
        key_a = reg_a.json()["user"]["api_key"]
        hdr_a = {"Authorization": f"Bearer {token_a}"}

        reg_b = client.post(
            f"{api_url}/api/v1/auth/register",
            json={"full_name": "Isolation Check", "email": secondary_email, "password": password},
        )
        assert reg_b.status_code == 201, f"Register B failed: {reg_b.text}"
        token_b = reg_b.json()["access_token"]
        hdr_b = {"Authorization": f"Bearer {token_b}"}

        # 3. Execute all 4 SDK agents for N rounds
        sdk_cfg = SDKConfig(api_url=api_url, api_key=key_a, timeout=15.0)
        for r in range(1, rounds + 1):
            _run_research_agent(sdk_cfg, r)
            _run_code_reviewer_agent(sdk_cfg, r)
            _run_checkout_support_agent(sdk_cfg, r)
            _run_data_analyst_agent(sdk_cfg, r)

        expected_total = rounds * 4
        # 4. Validate list, stats, suggestions, and per-trace diagnostics
        traces_a = client.get(f"{api_url}/api/v1/traces?page=1&page_size=50", headers=hdr_a).json()
        assert traces_a["total"] == expected_total, f"Expected {expected_total}, got {traces_a['total']}"

        stats_a = client.get(f"{api_url}/api/v1/traces/stats", headers=hdr_a).json()
        assert stats_a["total_traces"] == expected_total
        assert stats_a["unique_agents"] == 4
        assert stats_a["failed_count"] == rounds

        ws_sug = client.get(f"{api_url}/api/v1/traces/suggestions", headers=hdr_a).json()
        titles = [s["title"] for s in ws_sug["suggestions"]]
        assert ws_sug["total_analyzed"] == expected_total
        assert ws_sug["health_score"] < 80, f"Expected degraded score, got {ws_sug['health_score']}"
        assert any("CheckoutSupportAgent" in t for t in titles), f"Missing agent failure suggestion: {titles}"
        assert any("Timeout / 504" in t for t in titles), f"Missing error pattern clustering: {titles}"
        assert any("security_scan" in t for t in titles), f"Missing slow tool suggestion: {titles}"
        assert any("draft_review" in t for t in titles), f"Missing slow step suggestion: {titles}"

        # Per-trace suggestions check on a failed CheckoutSupportAgent trace
        failed_trace = next(t for t in traces_a["items"] if t["status"] == "failed")
        t_sug = client.post(
            f"{api_url}/api/v1/traces/{failed_trace['trace_id']}/suggestions?use_ai=false",
            headers=hdr_a,
        ).json()
        assert t_sug["health_score"] < 60

        # 5. Cross-user isolation verification
        traces_b = client.get(f"{api_url}/api/v1/traces", headers=hdr_b).json()
        stats_b = client.get(f"{api_url}/api/v1/traces/stats", headers=hdr_b).json()
        assert traces_b["total"] == 0, f"Isolation breach! User B saw {traces_b['total']} traces"
        assert stats_b["total_traces"] == 0
        assert client.get(f"{api_url}/api/v1/traces/{failed_trace['trace_id']}", headers=hdr_b).status_code == 404

        print(f"BENCHMARK_PASS=True ROUNDS={rounds} TRACES={expected_total} AGENTS=4")
        print(f"STATS completed={stats_a['completed_count']} failed={stats_a['failed_count']} steps={stats_a['total_steps']} tools={stats_a['total_tool_calls']}")
        print(f"HEALTH_SCORE={ws_sug['health_score']} SUGGESTIONS={len(ws_sug['suggestions'])}")
        for s in ws_sug["suggestions"]:
            print(f"  - [{s['severity'].upper()}] {s['title']} ({s.get('metric_value')})")
        print("ISOLATION_PASS=True (User B saw 0 traces and got 404 on User A trace)")

        # 6. Clean up temporary benchmark records unless --keep is passed
        if not keep:
            for item in traces_a["items"]:
                client.delete(f"{api_url}/api/v1/traces/{item['trace_id']}", headers=hdr_a)
            db_path = ROOT / "agentpulse.db"
            if db_path.exists():
                conn = sqlite3.connect(str(db_path))
                conn.execute("DELETE FROM users WHERE email IN (?, ?)", (primary_email, secondary_email))
                conn.commit()
                conn.close()
            print("CLEANUP_PASS=True")

    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Run AgentPulse 4-agent SDK benchmark suite.")
    parser.add_argument("--api-url", default=os.environ.get("AGENTPULSE_API_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--rounds", type=int, default=2, help="Number of rounds across all 4 agents")
    parser.add_argument("--keep", action="store_true", help="Keep temporary benchmark user/traces")
    args = parser.parse_args()
    return run_benchmark(args.api_url.rstrip("/"), max(1, args.rounds), args.keep)


if __name__ == "__main__":
    raise SystemExit(main())
