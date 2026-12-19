# AgentPulse

**AI Agent Observability and Evaluation Platform**

AgentPulse is an open-source platform that helps AI developers understand, monitor, test, debug, and improve their AI agents. It provides comprehensive observability into agent execution, enabling developers to track performance, costs, errors, and quality metrics.

---

## 🎯 Problem Statement

Building reliable AI agents is challenging because:

- **Black-box execution**: Developers cannot see the internal execution flow of their agents
- **Debugging complexity**: Multi-step agent workflows are difficult to trace and debug
- **Cost opacity**: API costs and token usage are hard to monitor in real-time
- **Quality inconsistency**: Agent outputs can be inaccurate or inconsistent
- **Regression risk**: Prompt or model changes can silently break existing functionality
- **No automated testing**: Lack of regression testing for agent behavior

---

## ✨ Features

### Current (Phase 1, Phase 2 & Phase 3 Complete)
- ✅ **FastAPI Backend** - Modern, fast, async Python web framework
- ✅ **Health Endpoints** - Service and database health checks
- ✅ **Agent Observability Engine** - Trace creation, retrieval, execution steps, tool call logging
- ✅ **SQLite Database** - Lightweight, zero-config database
- ✅ **SQLAlchemy ORM** - Relational models (`AgentExecution`, `ExecutionStep`, `ToolCall`) with cascading relationships
- ✅ **Pydantic Validation** - Strict request/response validation schemas
- ✅ **Pydantic Settings** - Environment-based configuration
- ✅ **Structured Logging** - Professional logging with structlog
- ✅ **Comprehensive Tests** - 16 passing Pytest tests covering health checks, trace creation, retrieval, and pagination
- ✅ **API Documentation** - Auto-generated Swagger/OpenAPI docs
- ✅ **Code Quality** - Ruff for linting and formatting
- ✅ **Python SDK** - Lightweight client SDK in `sdk/` with context managers for step/tool tracking
- ✅ **SDK Tests** - 47 passing pytest tests with httpx mocking

### Upcoming (Roadmap)
- 🔄 **Evaluation Engine** - Response quality metrics, custom evaluators
- 🔄 **Testing Engine** - Automated regression testing
- 🔄 **Dashboard** - Visual analytics and trace visualization
- 🔄 **CLI** - Command-line tools for developers
- 🔄 **Advanced Integrations** - OpenTelemetry, MCP, PostgreSQL, Redis

---

## 🚀 Quick Start

### Prerequisites
- Python 3.13+ (or 3.12+)
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/Pawan2141-git/AgentPulse.git
cd AgentPulse

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows:
.venv\Scripts\activate
# Linux/Mac:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment file
cp .env.example .env

# Run the application
python -m app.main
```

The server will start at `http://localhost:8000`

### Using the Python SDK

The `sdk/` directory contains a lightweight Python client SDK that makes it easy to send traces from any AI agent to the AgentPulse backend.

```bash
# Install the SDK in editable mode
cd sdk
pip install -e .
```

**Quick example:**
```python
from agentpulse import Tracer

with Tracer(agent_name="MyAgent") as tracer:
    with tracer.step("Analyze", step_type="thought") as step:
        result = do_something()
        step.complete(output_data=result)
    with tracer.tool_call("web_search") as tool:
        results = search_web()
        tool.complete(output_data=results)
# Trace is automatically submitted on context exit
```

See `sdk/README.md` for full SDK documentation including installation, API reference, error handling, and testing.

### Access Points
- **API Root**: http://localhost:8000/
- **Swagger Docs**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc
- **Health Check**: http://localhost:8000/health
- **Versioned Health**: http://localhost:8000/api/v1/health
- **DB Health**: http://localhost:8000/api/v1/health/db
- **Traces API**: http://localhost:8000/api/v1/traces

---

## 🧪 Running Tests

```bash
# Run all tests
pytest

# Run with verbose output
pytest -v

# Run with coverage
pytest --cov=app --cov-report=term-missing
```

---

## 📁 Project Structure

```
AgentPulse/
├── app/
│   ├── __init__.py
│   ├── main.py                 # FastAPI application entry point
│   ├── core/
│   │   ├── __init__.py
│   │   └── config.py           # Pydantic settings
│   ├── database/
│   │   ├── __init__.py
│   │   ├── connection.py       # DB session management
│   │   └── base.py             # SQLAlchemy base model
│   ├── models/
│   │   ├── __init__.py         # Model exports (AgentExecution, ExecutionStep, ToolCall)
│   │   └── trace.py            # Trace database ORM models
│   ├── schemas/
│   │   ├── __init__.py         # Schema exports
│   │   └── trace.py            # Pydantic validation & response schemas
│   ├── api/
│   │   ├── __init__.py
│   │   └── routes/
│   │       ├── __init__.py
│   │       ├── health.py       # Health check endpoints
│   │       └── traces.py       # Agent observability endpoints
│   └── services/
│       ├── __init__.py         # Service exports
│       └── trace_service.py    # Business logic for trace CRUD & pagination
├── tests/
│   ├── __init__.py
│   ├── test_health.py          # Health endpoint tests
│   └── test_traces.py          # Trace endpoint and pagination tests
├── docs/
├── examples/
├── .env.example
├── .gitignore
├── pyproject.toml
├── requirements.txt
├── README.md
└── PROJECT_CONTEXT.md
```

---

## 🔧 Configuration

Environment variables (`.env`):

| Variable | Description | Default |
|----------|-------------|---------|
| `APP_NAME` | Application name | `AgentPulse` |
| `APP_VERSION` | Application version | `0.1.0` |
| `ENVIRONMENT` | Environment (development/production) | `development` |
| `DEBUG` | Enable debug mode | `true` |
| `DATABASE_URL` | Database connection string | `sqlite:///./agentpulse.db` |
| `API_PREFIX` | API version prefix | `/api/v1` |

---

## 📚 API Endpoints

### Root & Health Checks
- `GET /` - Application info
- `GET /health` - Basic health check
- `GET /api/v1/health` - Versioned health check
- `GET /api/v1/health/db` - Health check with database connectivity

### Agent Observability (Traces)
- `POST /api/v1/traces` - Submit and persist a new agent execution trace (with optional steps & tool calls)
- `GET /api/v1/traces` - List stored execution traces with pagination (`page`, `page_size`, `agent_name`, `status`)
- `GET /api/v1/traces/{trace_id}` - Retrieve detailed trace by `trace_id` including all execution steps and tool calls

---

## 🛠 Development

### Code Quality
```bash
# Lint with Ruff
ruff check .

# Format with Ruff
ruff format .
```

### Database
The SQLite database file (`agentpulse.db`) is created automatically on first run.

---

## 📦 Dependencies

### Core
- **FastAPI** - Modern web framework
- **Uvicorn** - ASGI server
- **SQLAlchemy** - Database ORM
- **Pydantic** - Data validation
- **Pydantic Settings** - Configuration management
- **Python-dotenv** - Environment loading

### Development
- **Pytest** - Testing framework
- **HTTPX** - Async HTTP client for testing
- **Structlog** - Structured logging
- **Ruff** - Fast Python linter/formatter

---

## 🗺 Roadmap

See [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) for detailed development roadmap and current status.

---

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

---

## 📄 License

MIT License - see LICENSE file for details.

---

## 🙏 Acknowledgments

Built with ❤️ for the AI engineering community.
