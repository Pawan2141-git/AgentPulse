# AgentPulse

**Real-time AI Agent Observability & Optimization Console.**  
Trace every step, catch tool bottlenecks, isolate user workspaces, and get live AI-powered fix suggestions.

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=22C55E)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Python SDK](https://img.shields.io/badge/Python-3.12+-3776AB?style=flat-square&logo=python&logoColor=white)

## Live Links

- **Dashboard (Vercel):** https://agent-pulse-peach.vercel.app
- **API Backend (Render):** https://agentpulse-api-g6ln.onrender.com
- **API Docs (Swagger):** https://agentpulse-api-g6ln.onrender.com/docs

## Features

- **Trace Waterfall Inspector** — View every agent step, tool call, latency (ms), error, and JSON payload.
- **Health Score & AI Suggestions** — Auto-detects failing agents, `Timeout / 504`, slow tools/steps, and runs live AI reviews.
- **Auth & Per-User Isolation** — Login, Register, Forgot/Reset Password, and personal `ap_...` API keys per workspace.
- **Dark Tech UI** — Responsive dashboard built with `Fira Sans` + `Fira Code` and Status Green (`#22C55E`) accents.

## Connect Your Agent (Production)

1. Open **https://agent-pulse-peach.vercel.app** → create an account (**New User**).
2. Copy your personal `ap_...` key from **Settings → Account & Client API Key**.
3. Send traces using Python SDK or REST API:

```bash
pip install git+https://github.com/Pawan2141-git/AgentPulse.git#subdirectory=sdk
```

```python
import os
from agentpulse import SDKConfig, Tracer

config = SDKConfig(
    api_url="https://agentpulse-api-g6ln.onrender.com",
    api_key=os.environ["AGENTPULSE_API_KEY"],
)

with Tracer("SupportBot", config=config) as t:
    with t.step("analyze_query", step_type="reasoning") as s:
        s.complete(output_data={"intent": "order_status"})
    with t.tool_call("fetch_order") as tc:
        tc.complete(output_data={"status": "shipped"})
```

```bash
curl -X POST https://agentpulse-api-g6ln.onrender.com/api/v1/traces \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ap_YOUR_KEY_HERE" \
  -d '{"agent_name":"SupportBot","status":"completed","duration_ms":420}'
```

## Local Setup

```powershell
# Backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Frontend
cd dashboard\vite-project
npm run dev
```

## Tests & Benchmark

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe scripts\agent_benchmark_suite.py --rounds 3
```
