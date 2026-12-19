"""End-to-end example: trace a simple AI agent with AgentPulse SDK.

This example simulates a research agent that:
1. Receives a user query
2. Analyzes the intent (a step)
3. Searches the web (a tool call)
4. Synthesizes an answer (a step)

The complete trace is submitted to the AgentPulse backend at
http://127.0.0.1:8000/api/v1/traces when the tracer context exits.

Prerequisites:
    - AgentPulse backend running on port 8000
    - SDK installed: pip install -e .  (from the sdk/ directory)

Run:
    python examples/basic_agent.py
"""

from __future__ import annotations

import sys
import time

from agentpulse import (
    AgentPulseError,
    APIError,
    Tracer,
    TransportError,
)


def simulate_llm_call(prompt: str) -> str:
    """Simulate an LLM call by returning a canned response."""
    time.sleep(0.1)
    return f"LLM response to: {prompt}"


def simulate_web_search(query: str) -> dict:
    """Simulate a web search tool call."""
    time.sleep(0.15)
    return {
        "query": query,
        "results": [
            {"title": "AgentPulse Docs", "url": "https://agentpulse.example.com"},
            {"title": "Python SDK Guide", "url": "https://agentpulse.example.com/sdk"},
        ],
    }


def main() -> None:
    agent_name = "ResearchAgent"
    user_query = "What are the best practices for building reliable AI agents?"

    print(f"[AgentPulse] Starting trace for agent: {agent_name}")
    print(f"[AgentPulse] User query: {user_query}\n")

    try:
        with Tracer(agent_name=agent_name) as tracer:

            # --- Step 1: Analyze the user's intent ---
            with tracer.step("Analyze query", step_type="thought") as step:
                intent = simulate_llm_call(
                    f"Extract the intent from: {user_query}"
                )
                step.complete(
                    output_data={"intent": "research_best_practices", "raw": intent}
                )
                print(f"[Step] Analyze query -> {intent}")

            # --- Step 2: Search the web ---
            with tracer.tool_call("web_search") as tool:
                search_results = simulate_web_search("AI agent best practices")
                tool.complete(output_data=search_results)
                print(f"[Tool] web_search -> {len(search_results['results'])} results")

            # --- Step 3: Synthesize the final answer ---
            with tracer.step("Synthesize answer", step_type="llm_call") as step:
                answer = simulate_llm_call(
                    f"Synthesize an answer for: {user_query}"
                )
                step.complete(output_data={"answer": answer})
                print(f"[Step] Synthesize answer -> {answer}")

        print("\n[AgentPulse] Trace submitted successfully!")

    except TransportError as exc:
        print(f"[AgentPulse] Network error: Could not reach the backend.", file=sys.stderr)
        print(f"           Make sure the AgentPulse server is running on port 8000.", file=sys.stderr)
        print(f"           Details: {exc}", file=sys.stderr)
        sys.exit(1)
    except APIError as exc:
        print(f"[AgentPulse] API error (HTTP {exc.status_code}): {exc}", file=sys.stderr)
        sys.exit(1)
    except AgentPulseError as exc:
        print(f"[AgentPulse] SDK error: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
