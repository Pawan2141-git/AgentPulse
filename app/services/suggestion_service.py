"""Actionable client suggestions engine for AgentPulse traces."""

from __future__ import annotations

import os
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.trace import AgentExecution


def _clamp_score(score: float) -> int:
    return int(max(0, min(100, round(score))))


def generate_workspace_suggestions(db: Session, user_id: int | None = None) -> dict[str, Any]:
    """Analyze the current user's traces and produce actionable client suggestions."""
    stmt = (
        select(AgentExecution)
        .options(
            selectinload(AgentExecution.steps),
            selectinload(AgentExecution.tool_calls),
        )
        .order_by(AgentExecution.started_at.desc())
    )
    if user_id is not None:
        stmt = stmt.where(AgentExecution.user_id == user_id)

    executions = list(db.execute(stmt).scalars().all())
    suggestions: list[dict[str, Any]] = []

    if not executions:
        return {
            "health_score": 100,
            "total_analyzed": 0,
            "suggestions": [
                {
                    "id": "onboarding-first-run",
                    "severity": "tip",
                    "category": "onboarding",
                    "title": "Run your first traced agent",
                    "description": (
                        "Abhi aapke account me koi execution data nahi hai. "
                        "Ek live run karte hi AgentPulse automatically speed, errors, aur optimization tips dikhayega."
                    ),
                    "action": "Upar 'Run Agent' button dabayein ya Settings se apni ap_... API key SDK me lagayein.",
                    "impact": "Instant diagnostics & health score",
                    "agent_name": None,
                    "metric_value": "0 traces",
                }
            ],
        }

    total = len(executions)
    failed_execs = [e for e in executions if (e.status or "").lower() == "failed"]
    durations = [float(e.duration_ms) for e in executions if e.duration_ms is not None and e.duration_ms >= 0]
    avg_ms = sum(durations) / len(durations) if durations else 0.0
    failure_rate = (len(failed_execs) / total) * 100.0

    # Score calculation starts at 100 and deducts for failures and slowness
    score = 100.0
    score -= min(50.0, failure_rate * 0.9)
    if avg_ms > 5000:
        score -= 20.0
    elif avg_ms > 2500:
        score -= 10.0

    # 1. Reliability: Failing agents
    if failed_execs:
        agent_fails: dict[str, list[AgentExecution]] = {}
        for ex in failed_execs:
            agent_fails.setdefault(ex.agent_name, []).append(ex)

        worst_agent, worst_runs = max(agent_fails.items(), key=lambda kv: len(kv[1]))
        sample_error = next((r.error_message for r in worst_runs if r.error_message), None)
        err_hint = f" Latest error: {sample_error[:120]}" if sample_error else ""
        suggestions.append(
            {
                "id": f"reliability-fail-{worst_agent}",
                "severity": "critical" if failure_rate >= 20 else "warning",
                "category": "reliability",
                "title": f"Fix recurring failures in {worst_agent}",
                "description": (
                    f"{len(failed_execs)} out of {total} runs ({failure_rate:.1f}%) failed.{err_hint}"
                ),
                "action": "Retries with exponential backoff, strict input validation, aur fallback model/tool add karein.",
                "impact": f"Up to +{min(50, int(round(failure_rate * 0.9)))} health score",
                "agent_name": worst_agent,
                "metric_value": f"{failure_rate:.1f}% failed",
            }
        )

    # 2. Tooling & step bottlenecks: Failed or slow tool calls / steps
    failed_tools: dict[str, int] = {}
    slow_tools: dict[str, list[float]] = {}
    slow_steps: dict[str, list[float]] = {}
    error_patterns: dict[str, int] = {}
    for ex in executions:
        if ex.error_message:
            low_err = ex.error_message.lower()
            if any(k in low_err for k in ("timeout", "504", "timed out")):
                error_patterns["Timeout / 504"] = error_patterns.get("Timeout / 504", 0) + 1
            elif any(k in low_err for k in ("429", "rate limit", "quota")):
                error_patterns["Rate Limit / 429"] = error_patterns.get("Rate Limit / 429", 0) + 1
            elif any(k in low_err for k in ("401", "403", "unauthorized", "api key")):
                error_patterns["Auth / API Key"] = error_patterns.get("Auth / API Key", 0) + 1
        for st_rec in ex.steps:
            if st_rec.duration_ms is not None and st_rec.duration_ms > 2000:
                slow_steps.setdefault(st_rec.step_name, []).append(float(st_rec.duration_ms))
        for tc in ex.tool_calls:
            st = (tc.status or "").lower()
            if st in ("error", "failed") or tc.error_message:
                failed_tools[tc.tool_name] = failed_tools.get(tc.tool_name, 0) + 1
            if tc.duration_ms is not None and tc.duration_ms > 2000:
                slow_tools.setdefault(tc.tool_name, []).append(float(tc.duration_ms))

    if error_patterns:
        pattern_name, pattern_count = max(error_patterns.items(), key=lambda kv: kv[1])
        action_map = {
            "Timeout / 504": "Downstream timeout badhayein, caching add karein, ya circuit-breaker fallback use karein.",
            "Rate Limit / 429": "Exponential backoff with jitter lagayein aur burst calls throttle karein.",
            "Auth / API Key": "Settings me API key validity/rotation check karein aur startup health-check add karein.",
        }
        suggestions.append(
            {
                "id": f"error-pattern-{pattern_name.lower().replace(' ', '-').replace('/', '')}",
                "severity": "critical",
                "category": "reliability",
                "title": f"Recurring error pattern: {pattern_name}",
                "description": f"Detected {pattern_count} trace(s) failing with '{pattern_name}' signatures.",
                "action": action_map[pattern_name],
                "impact": "Eliminates repeated failure class",
                "agent_name": None,
                "metric_value": f"{pattern_count} hits",
            }
        )

    if failed_tools:
        tool_name, fail_count = max(failed_tools.items(), key=lambda kv: kv[1])
        score -= min(15.0, fail_count * 4.0)
        suggestions.append(
            {
                "id": f"tool-error-{tool_name}",
                "severity": "critical",
                "category": "tooling",
                "title": f"Stabilize '{tool_name}' tool calls",
                "description": f"Tool '{tool_name}' failed {fail_count} time(s) across your recent traces.",
                "action": "Tool ke timeout, API key check, aur circuit-breaker fallback ko verify karein.",
                "impact": "Fewer broken agent workflows",
                "agent_name": None,
                "metric_value": f"{fail_count} tool errors",
            }
        )

    if slow_tools:
        tool_name, tool_durs = max(slow_tools.items(), key=lambda kv: sum(kv[1]) / len(kv[1]))
        tool_avg = sum(tool_durs) / len(tool_durs)
        suggestions.append(
            {
                "id": f"tool-slow-{tool_name}",
                "severity": "warning",
                "category": "performance",
                "title": f"Speed up bottleneck tool '{tool_name}'",
                "description": f"'{tool_name}' averages {round(tool_avg)} ms per call — this is slowing down responses.",
                "action": "Response caching lagayein, smaller payload bhejein, ya independent tool calls ko parallel run karein.",
                "impact": f"Save ~{round(tool_avg * 0.4)} ms per run",
                "agent_name": None,
                "metric_value": f"{round(tool_avg)} ms avg",
            }
        )

    if slow_steps:
        step_name, step_durs = max(slow_steps.items(), key=lambda kv: sum(kv[1]) / len(kv[1]))
        step_avg = sum(step_durs) / len(step_durs)
        suggestions.append(
            {
                "id": f"step-slow-{step_name}",
                "severity": "tip",
                "category": "performance",
                "title": f"Optimize slow step '{step_name}'",
                "description": f"Step '{step_name}' averages {round(step_avg)} ms across recent runs.",
                "action": "Prompt context trim karein, intermediate output chhota rakhein, ya lighter model route karein.",
                "impact": f"Save ~{round(step_avg * 0.3)} ms per run",
                "agent_name": None,
                "metric_value": f"{round(step_avg)} ms avg",
            }
        )

    # 3. Overall latency check
    if avg_ms > 3000:
        suggestions.append(
            {
                "id": "perf-high-avg-latency",
                "severity": "warning",
                "category": "performance",
                "title": "Reduce average execution latency",
                "description": f"Your agents average {round(avg_ms)} ms per execution (target < 2,500 ms for snappy UX).",
                "action": "Simple queries ke liye lighter/faster model route karein aur streaming responses enable karein.",
                "impact": "Faster client response times",
                "agent_name": None,
                "metric_value": f"{round(avg_ms)} ms avg",
            }
        )

    # 4. Step density optimization
    heavy_traces = [e for e in executions if len(e.steps) >= 5]
    if heavy_traces:
        suggestions.append(
            {
                "id": "perf-step-consolidation",
                "severity": "tip",
                "category": "performance",
                "title": "Simplify multi-step chains",
                "description": f"{len(heavy_traces)} trace(s) used 5+ execution steps, which adds latency and token cost.",
                "action": "Similar reasoning steps ko ek structured prompt me combine karke extra LLM round-trips kam karein.",
                "impact": "Lower token cost & latency",
                "agent_name": heavy_traces[0].agent_name,
                "metric_value": f"{len(heavy_traces)} heavy traces",
            }
        )

    # 5. Healthy state message if no issues
    if not suggestions:
        suggestions.append(
            {
                "id": "workspace-healthy",
                "severity": "healthy",
                "category": "reliability",
                "title": "All agents are performing smoothly",
                "description": (
                    f"{total} trace(s) analyzed with 100% completion rate and {round(avg_ms)} ms average latency."
                ),
                "action": "Ab edge-case prompts (empty input, bad API response) test karke resilience aur strong banayein.",
                "impact": "Production-ready confidence",
                "agent_name": None,
                "metric_value": f"{round(avg_ms)} ms avg",
            }
        )

    return {
        "health_score": _clamp_score(score),
        "total_analyzed": total,
        "suggestions": suggestions,
    }


def _build_trace_rule_suggestions(trace: AgentExecution) -> tuple[int, list[dict[str, Any]]]:
    score = 100.0
    items: list[dict[str, Any]] = []

    if (trace.status or "").lower() == "failed":
        score -= 45.0
        err_msg = trace.error_message or "Execution terminated with failed status."
        items.append(
            {
                "id": f"trace-failed-{trace.trace_id}",
                "severity": "critical",
                "category": "reliability",
                "title": "Execution failed — add guardrails & retry",
                "description": err_msg[:220],
                "action": "Failing step par try/except fallback, input validation, aur 1–2 controlled retries lagayein.",
                "impact": "Prevents user-facing failures",
                "agent_name": trace.agent_name,
                "metric_value": "failed",
            }
        )

    # Failed tool calls in this trace
    for tc in trace.tool_calls:
        if (tc.status or "").lower() in ("error", "failed") or tc.error_message:
            score -= 20.0
            items.append(
                {
                    "id": f"trace-tool-err-{tc.id}",
                    "severity": "critical",
                    "category": "tooling",
                    "title": f"Tool '{tc.tool_name}' returned an error",
                    "description": (tc.error_message or "Tool execution failed.")[:200],
                    "action": "Tool input schema verify karein aur unreachable tool ke liye graceful fallback text dein.",
                    "impact": "Higher task completion rate",
                    "agent_name": trace.agent_name,
                    "metric_value": tc.status,
                }
            )
        elif tc.duration_ms is not None and tc.duration_ms > 2000:
            score -= 10.0
            items.append(
                {
                    "id": f"trace-tool-slow-{tc.id}",
                    "severity": "warning",
                    "category": "performance",
                    "title": f"Tool '{tc.tool_name}' is the latency bottleneck",
                    "description": f"This single tool call took {round(tc.duration_ms)} ms.",
                    "action": "Add short-TTL caching or tighten the tool query / timeout limit.",
                    "impact": f"Could cut ~{round(tc.duration_ms * 0.4)} ms",
                    "agent_name": trace.agent_name,
                    "metric_value": f"{round(tc.duration_ms)} ms",
                }
            )

    if trace.duration_ms is not None and trace.duration_ms > 3500:
        score -= 10.0
        items.append(
            {
                "id": f"trace-latency-{trace.trace_id}",
                "severity": "warning",
                "category": "performance",
                "title": "Total trace duration is above 3.5s",
                "description": f"End-to-end execution took {round(trace.duration_ms)} ms.",
                "action": "Long prompts trim karein, max_tokens limit set karein, ya faster local/cloud model use karein.",
                "impact": "Snappier user experience",
                "agent_name": trace.agent_name,
                "metric_value": f"{round(trace.duration_ms)} ms",
            }
        )

    if not items:
        items.append(
            {
                "id": f"trace-healthy-{trace.trace_id}",
                "severity": "healthy",
                "category": "reliability",
                "title": "Clean execution — no critical issues found",
                "description": (
                    f"{len(trace.steps)} step(s) and {len(trace.tool_calls)} tool call(s) completed smoothly."
                ),
                "action": "Is trace ko regression baseline ke taur par use karein jab naya prompt/model test karein.",
                "impact": "Stable production behavior",
                "agent_name": trace.agent_name,
                "metric_value": f"{round(trace.duration_ms or 0)} ms",
            }
        )

    return _clamp_score(score), items


async def generate_trace_suggestions(
    trace: AgentExecution,
    use_ai: bool = False,
) -> dict[str, Any]:
    """Generate diagnostic suggestions (and optional local AI review) for a single trace."""
    score, suggestions = _build_trace_rule_suggestions(trace)
    ai_summary: str | None = None
    ai_source = "rules"

    if use_ai:
        omni_key = os.environ.get("OMNIROUTE_API_KEY", "local")
        step_summary = ", ".join(
            f"{s.step_name}({s.status}, {round(s.duration_ms or 0)}ms)" for s in trace.steps[:8]
        ) or "none"
        tool_summary = ", ".join(
            f"{t.tool_name}({t.status}, {round(t.duration_ms or 0)}ms)" for t in trace.tool_calls[:8]
        ) or "none"
        prompt = (
            f"You are an AI agent observability advisor. Give 2-3 concise, practical client suggestions "
            f"in simple Hinglish/English to improve this agent trace.\n"
            f"Agent: {trace.agent_name}\n"
            f"Status: {trace.status}\n"
            f"Duration: {round(trace.duration_ms or 0)} ms\n"
            f"Error: {trace.error_message or 'none'}\n"
            f"Steps: {step_summary}\n"
            f"Tool calls: {tool_summary}\n"
        )
        try:
            async with httpx.AsyncClient(trust_env=False, timeout=20.0) as client:
                res = await client.post(
                    "http://127.0.0.1:20128/v1/chat/completions",
                    headers={"Authorization": f"Bearer {omni_key}"},
                    json={
                        "model": "unlimited",
                        "messages": [
                            {"role": "system", "content": "Give concise, actionable bullet points."},
                            {"role": "user", "content": prompt},
                        ],
                        "max_tokens": 180,
                    },
                )
                if res.status_code == 200:
                    data = res.json()
                    ai_summary = (
                        data.get("choices", [{}])[0].get("message", {}).get("content") or ""
                    ).strip() or None
                    if ai_summary:
                        ai_source = data.get("model") or "omniroute"
        except Exception:
            ai_summary = None

    return {
        "trace_id": trace.trace_id,
        "health_score": score,
        "ai_summary": ai_summary,
        "source": ai_source,
        "suggestions": suggestions,
    }
