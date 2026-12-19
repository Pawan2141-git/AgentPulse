"""Custom exceptions for AgentPulse SDK."""

class AgentPulseError(Exception):
    """Base exception for all AgentPulse SDK errors."""
    pass

class ConfigurationError(AgentPulseError):
    """Raised when the SDK is misconfigured."""
    pass

class TransportError(AgentPulseError):
    """Raised when there is an error communicating with the backend."""
    pass

class APIError(AgentPulseError):
    """Raised when the API returns an error response."""
    def __init__(self, message: str, status_code: int = None, detail: str = None):
        super().__init__(message)
        self.status_code = status_code
        self.detail = detail
