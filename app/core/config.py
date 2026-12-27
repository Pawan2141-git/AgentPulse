"""Application configuration using Pydantic Settings."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "AgentPulse"
    app_version: str = "0.1.0"
    environment: str = "development"
    debug: bool = True

    # Database (SQLite for local dev, PostgreSQL URL for production e.g. Neon / Supabase)
    database_url: str = "sqlite:///./agentpulse.db"

    # API & Security
    api_prefix: str = "/api/v1"
    secret_key: str = "agentpulse-local-dev-secret-change-in-production"
    token_expire_minutes: int = 1440
    auth_required: bool = False
    cors_origins: str = "*"

    # SMTP Email (optional in local dev; required for password reset emails in production)
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str | None = None
    smtp_use_tls: bool = True

    # Cloud LLM Gateway (OpenAI-compatible: OpenRouter, Groq, Gemini OpenAI endpoint, OpenAI)
    llm_api_url: str | None = None
    llm_api_key: str | None = None
    llm_model: str = "gemini-2.0-flash"

    @property
    def normalized_database_url(self) -> str:
        """Normalize Postgres URLs to use psycopg2 driver under SQLAlchemy 2.x."""
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg2://" + url[len("postgresql://") :]
        return url

    @property
    def is_dev(self) -> bool:
        """Return True only when explicitly running in local development with debug enabled."""
        return self.environment.lower() == "development" and self.debug

    @property
    def smtp_configured(self) -> bool:
        """Return True when minimum SMTP settings are present."""
        return bool(self.smtp_host and (self.smtp_from or self.smtp_user))

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        items = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return items or ["*"]


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
