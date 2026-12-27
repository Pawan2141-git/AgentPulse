# AgentPulse

**Real-time AI Agent Observability & Optimization Console.**  
Trace every step, catch tool bottlenecks, isolate user workspaces, and get live AI-powered fix suggestions.

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=22C55E)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Python SDK](https://img.shields.io/badge/Python-3.12+-3776AB?style=flat-square&logo=python&logoColor=white)

---

## Features

- **Trace Waterfall Inspector** — View every agent step, tool call, latency (ms), error, and JSON payload.
- **Health Score & AI Suggestions** — Auto-detects failing agents, `Timeout / 504`, slow tools/steps, and runs live AI reviews (`OmniRoute → FreeLLMAPI → Ollama`).
- **Auth & Per-User Isolation** — Login, Register, Forgot/Reset Password, and personal `ap_...` API keys so every user only sees their own traces.
- **Dark Tech UI** — Responsive dashboard built with `Fira Sans` + `Fira Code` and Status Green (`#22C55E`) accents.

---

## Quick Start

```powershell
# 1. Start Backend (FastAPI)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# 2. Start Frontend (Vite Dashboard)
cd dashboard\vite-project
npm run dev
```

Open **http://127.0.0.1:5173** and create your account.  
API Docs: **http://127.0.0.1:8000/docs**

---

## Python SDK

```python
import os
from agentpulse import Tracer

with Tracer("MyAgent", api_key=os.environ["AGENTPULSE_API_KEY"]) as t:
    with t.tool_call("web_search") as tc:
        tc.complete(output_data={"results": 5})
```

---

## Verify & Benchmark

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\agent_benchmark_suite.py --rounds 3
```
