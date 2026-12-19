# AgentPulse - Project Context

**Last Updated:** 2026-12-19  
**Current Phase:** Phase 3 - Agent SDK & Integration  
**Status:** ✅ Complete (47/47 SDK tests passing, 16/16 backend tests passing)

---

## 🎯 Project Purpose

AgentPulse is an open-source AI Agent Observability, Testing, Monitoring, Evaluation, and Debugging Platform. Its purpose is to help AI developers understand, monitor, test, debug, and improve their AI agents.

---

## 🏗 Current Architecture

```
AgentPulse/
├── app/
│   ├── main.py                 # FastAPI application with lifespan
│   ├── core/
│   │   └── config.py           # Pydantic Settings configuration
│   ├── database/
│   │   ├── connection.py       # SQLAlchemy engine & session management
│   │   └── base.py             # Declarative base for models
│   ├── models/
│   │   ├── __init__.py         # Model exports (AgentExecution, ExecutionStep, ToolCall)
│   │   └── trace.py            # Trace database ORM models
│   ├── schemas/
│   │   ├── __init__.py         # Pydantic schemas (TraceCreate, TraceDetailResponse, etc.)
│   │   └── trace.py            # Validation & response schemas
│   ├── api/
│   │   └── routes/
│   │       ├── health.py       # Health check endpoints
│   │       └── traces.py       # Agent observability endpoints
│   └── services/
│       ├── __init__.py         # Service exports
│       └── trace_service.py    # Business logic for traces
├── tests/
│   ├── test_health.py          # Comprehensive health endpoint tests
│   └── test_traces.py          # Trace API and pagination tests
└── Configuration files
```

**Key Design Decisions:**
- Modular, layered architecture (routes → services → models)
- Dependency injection for database sessions
- Environment-based configuration via Pydantic Settings
- Async-first design with FastAPI
- SQLite for zero-config development
- Ruff for linting/formatting
- **Relational Trace Mapping**: One-to-many relationship from `AgentExecution` to `ExecutionStep` and `ToolCall`
- **Unique Trace IDs**: Automatic generation of `trc_...` IDs or support for client-provided IDs

---

## ✅ Implemented Features

### Phase 1: Backend Foundation
| Feature | Status | Details |
|---------|--------|---------|
| FastAPI Application | ✅ Complete | With lifespan, CORS, OpenAPI |
| Configuration Management | ✅ Complete | Pydantic Settings with .env support |
| Database Connection | ✅ Complete | SQLAlchemy with SQLite, session management |
| Health Endpoints | ✅ Complete | `/health`, `/api/v1/health`, `/api/v1/health/db` |
| Root Endpoint | ✅ Complete | Returns app info at `/` |
| API Documentation | ✅ Complete | Swagger at `/docs`, ReDoc at `/redoc` |
| Code Quality | ✅ Complete | Ruff configured; lint passes cleanly |

### Phase 2: Agent Observability Engine
| Feature | Status | Details |
|---------|--------|---------|
| Database Models | ✅ Complete | `AgentExecution`, `ExecutionStep`, `ToolCall` with relations |
| Trace Creation | ✅ Complete | `POST /api/v1/traces` with nested steps/tools support |
| Trace Retrieval | ✅ Complete | `GET /api/v1/traces/{trace_id}` with full detail |
| Trace Pagination | ✅ Complete | `GET /api/v1/traces` with `agent_name` and `status` filters |
| Validation | ✅ Complete | Strict Pydantic schemas for all trace operations |
| Unique IDs | ✅ Complete | Automatic unique ID generation for each trace |
| Error Handling | ✅ Complete | 404 for missing traces, 409 for duplicate IDs, 400 for bad input |
| Testing | ✅ Complete | 9 new tests (16 total) covering Phase 2 features |

### Test Results (Actual)
```
tests/test_health.py::TestRootEndpoint::test_root_endpoint PASSED        [  6%]
tests/test_health.py::TestHealthEndpoint::test_health_endpoint PASSED    [ 12%]
tests/test_health.py::TestHealthEndpoint::test_versioned_health_endpoint PASSED [ 18%]
tests/test_health.py::TestHealthEndpoint::test_db_health_endpoint PASSED [ 25%]
tests/test_health.py::TestApiDocumentation::test_docs_endpoint PASSED    [ 31%]
tests/test_health.py::TestApiDocumentation::test_redoc_endpoint PASSED   [ 37%]
tests/test_health.py::TestApiDocumentation::test_openapi_json PASSED     [ 43%]
tests/test_traces.py::TestTraceCreation::test_create_simple_trace PASSED [ 50%]
tests/test_traces.py::TestTraceCreation::test_create_trace_with_custom_id PASSED [ 56%]
tests/test_traces.py::TestTraceCreation::test_create_trace_duplicate_id_conflict PASSED [ 62%]
tests/test_traces.py::TestTraceCreation::test_create_trace_with_steps_and_tools PASSED [ 68%]
tests/test_traces.py::TestTraceRetrieval::test_get_trace_by_id PASSED    [ 75%]
tests/test_traces.py::TestTraceRetrieval::test_get_trace_not_found PASSED [ 81%]
tests/test_traces.py::TestTraceRetrieval::test_get_trace_empty_id PASSED [ 87%]
tests/test_traces.py::TestTracePagination::test_list_traces_pagination PASSED [ 93%]
tests/test_traces.py::TestTracePagination::test_list_traces_filtering PASSED [100%]

============================= 16 passed in 1.73s ==============================
```

---

## ✅ Phase 2 - Completed & Verified

| Item | Status |
|------|--------|
| AgentExecution Model | ✅ Implemented with all required fields |
| ExecutionStep Model | ✅ Implemented with relation to execution |
| ToolCall Model | ✅ Implemented with relation to execution |
| POST /api/v1/traces | ✅ Implemented and tested with nested data |
| GET /api/v1/traces | ✅ Implemented with pagination and filtering |
| GET /api/v1/traces/{id} | ✅ Implemented with full detail retrieval |
| Ruff Lint & Format | ✅ Clean; formatting applied to new modules |
| Test suite | ✅ 16/16 passed (100% success rate) |
| Documentation | ✅ README.md and PROJECT_CONTEXT.md updated |

---

## 📦 Dependencies

### Installed (via requirements.txt, all verified working)
```
fastapi>=0.115.0          -> 0.168.3
uvicorn[standard]>=0.32.0 -> 0.58.0
sqlalchemy>=2.0.0         -> 2.1.10
pydantic>=2.10.0          -> 2.14.4
pydantic-settings>=2.6.0  -> 2.16.4
python-dotenv>=1.0.0      -> 1.2.4
pytest>=8.3.0             -> 9.2.0
httpx>=0.27.0             -> 0.29.0
structlog>=25.1.0         -> 26.1.0
ruff>=0.8.0               -> 0.17.8
pytest-asyncio>=0.24.0    -> 1.5.0
```

---

## 🔧 Important Technical Decisions

1. **Service Layer Pattern**: Implemented `trace_service.py` to decouple business logic (DB queries, ID generation, validation logic) from the API routing layer.
2. **Cascading Deletes**: Configured `cascade="all, delete-orphan"` on relationships to ensure that when a trace is deleted, all its steps and tool calls are removed automatically.
3. **UTC Timezone Awareness**: Used `datetime.now(UTC)` for all timestamps to ensure consistent, timezone-aware logging.
4. **Selectinloading**: Used SQLAlchemy's `selectinload` for eager loading of steps and tool calls in a single query to optimize performance when retrieving trace details.

---

## ✅ Phase 3 - Agent SDK & Integration - Complete

**Goal:** Provide an easy-to-use Python SDK for developers to integrate AgentPulse into their agents.

### Implemented Features:
| Feature | Status | Details |
|---------|--------|---------|
| Python Client SDK | ✅ Complete | `sdk/src/agentpulse/` - `Tracer`, `Client`, step/tool context managers |
| Context Managers | ✅ Complete | `with Tracer(...) as t`, `t.step(...)`, `t.tool_call(...)` |
| Custom Exception Hierarchy | ✅ Complete | `AgentPulseError` → `ConfigurationError` / `TransportError` / `APIError` |
| HTTP Transport | ✅ Complete | httpx-based `Transport` with lazy client init |
| Unique Trace IDs | ✅ Complete | `trc_` + UUID4 hex[:16] |
| UTC Timestamps | ✅ Complete | Timezone-aware `datetime.now(timezone.utc)` |
| Payload Serialization | ✅ Complete | Matches backend `TraceCreate` schema via `_build_payload()` |
| Idempotent Submit | ✅ Complete | `_completed` flag prevents duplicate submissions |
| Testing | ✅ Complete | 47 pytest + httpx mock tests all passing |
| Documentation | ✅ Complete | `sdk/README.md` with installation, API reference, testing |
| Example | ✅ Complete | `sdk/examples/basic_agent.py` - end-to-end research agent |

### Test Results (Actual)
```
SDK tests:   47 passed (7 transport + 29 tracer + 11 client)
Backend tests: 16 passed
```

### Roadmap Items Still Planned (Future Phases):
- **Decorators**: `@pulse_trace` and `@pulse_step` for automatic tracking.
- **LangChain/LlamaIndex Integration**: Pre-built callbacks for popular agent frameworks.
- **Streaming Support**: Log steps in real-time as they occur rather than only at the end.
- **Middleware**: Fast-fail and background task support for SDK logging.

---

## 📝 Notes
- Phase 2 successfully transitions AgentPulse from a boilerplate FastAPI server to a functional observability platform.
- All observability data is persisted in SQLite with relational integrity.
- The system is ready to receive real trace data from external agents.
