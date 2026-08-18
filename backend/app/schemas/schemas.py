from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------- Models ----------
class ModelFileOut(BaseModel):
    id: str
    filename: str
    file_size: int
    model_config = ConfigDict(from_attributes=True)


class ModelVersionOut(BaseModel):
    id: str
    version: str
    base_model: str
    dataset_name: Optional[str] = None
    status: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ModelOut(BaseModel):
    id: str
    name: str
    base_model: str
    status: str
    created_at: datetime
    updated_at: datetime
    files: list[ModelFileOut] = []
    versions: list[ModelVersionOut] = []
    model_config = ConfigDict(from_attributes=True)


# ---------- Datasets ----------
class DatasetFileOut(BaseModel):
    id: str
    filename: str
    file_size: int
    model_config = ConfigDict(from_attributes=True)


class DatasetOut(BaseModel):
    id: str
    name: str
    file_count: int
    total_size: int
    created_at: datetime
    updated_at: datetime
    files: list[DatasetFileOut] = []
    model_config = ConfigDict(from_attributes=True)


# ---------- Training ----------
class TrainingRunCreate(BaseModel):
    model_id: str
    dataset_id: str
    method: str = "qlora"
    epochs: int = Field(default=3, ge=1, le=50)
    learning_rate: float = Field(default=2e-5, gt=0)
    batch_size: int = Field(default=4, ge=1, le=64)
    max_sequence_length: int = Field(default=2048, ge=128, le=8192)


class TrainingRunOut(BaseModel):
    id: str
    model_id: str
    dataset_id: str
    status: str
    method: str
    epochs: int
    learning_rate: float
    batch_size: int
    max_sequence_length: int
    progress: float
    loss: Optional[float] = None
    current_epoch: int
    current_step: int
    total_steps: int
    is_mock: int
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    error: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


# ---------- Inference ----------
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=8000)
    version_id: Optional[str] = None  # defaults to the model's latest ready version


# ---------- Errors ----------
class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None
