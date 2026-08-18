"""
Centralized application settings.

Everything here is overridable via environment variables (see .env.example).
Never commit real secrets — this file only defines defaults for local dev.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@postgres:5432/llmstudio"
    REDIS_URL: str = "redis://redis:6379/0"

    STORAGE_PATH: str = "/app/storage"

    DEFAULT_BASE_MODEL: str = "Qwen/Qwen2.5-1.5B"

    # When true (or when no CUDA GPU is detected), training runs a fast
    # simulated pipeline instead of real QLoRA fine-tuning. This keeps the
    # UI/API testable on machines without a GPU. Production training must
    # set this to false on GPU hardware.
    USE_MOCK_TRAINING: bool = True

    MAX_UPLOAD_SIZE_MB: int = 200

    MODEL_FILE_EXTENSIONS: tuple[str, ...] = (
        ".py", ".js", ".ts", ".java", ".cpp", ".txt", ".md", ".json", ".jsonl", ".csv",
    )
    DATASET_FILE_EXTENSIONS: tuple[str, ...] = (
        ".txt", ".md", ".csv", ".json", ".jsonl", ".py", ".js", ".ts", ".java", ".cpp", ".pdf",
    )

    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # Training defaults (mirror the frontend's Advanced Options defaults)
    DEFAULT_EPOCHS: int = 3
    DEFAULT_LEARNING_RATE: float = 2e-5
    DEFAULT_BATCH_SIZE: int = 4
    DEFAULT_MAX_SEQ_LENGTH: int = 2048

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


@lru_cache
def get_settings() -> Settings:
    return Settings()
