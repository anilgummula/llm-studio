import uuid
from datetime import datetime

from sqlalchemy import (
    Column, String, Integer, Float, DateTime, ForeignKey, Text, BigInteger,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db.database import Base


def gen_uuid():
    return str(uuid.uuid4())


# --- status string constants (kept as plain strings/columns, not enum
# types, so new statuses can be added without a migration) -----------------
MODEL_STATUSES = ("created", "training", "ready", "failed")
TRAINING_STATUSES = ("queued", "training", "completed", "failed", "cancelled")


class Model(Base):
    __tablename__ = "models"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    base_model = Column(String(255), nullable=False)
    status = Column(String(32), nullable=False, default="created")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    files = relationship("ModelFile", back_populates="model", cascade="all, delete-orphan")
    training_runs = relationship("TrainingRun", back_populates="model", cascade="all, delete-orphan")
    versions = relationship("ModelVersion", back_populates="model", cascade="all, delete-orphan")


class ModelFile(Base):
    """Files uploaded on the Add Model page (reference code/context, not training data)."""
    __tablename__ = "model_files"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    model_id = Column(UUID(as_uuid=False), ForeignKey("models.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(512), nullable=False)
    storage_path = Column(String(1024), nullable=False)
    file_size = Column(BigInteger, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    model = relationship("Model", back_populates="files")


class Dataset(Base):
    __tablename__ = "datasets"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    name = Column(String(255), nullable=False)
    file_count = Column(Integer, nullable=False, default=0)
    total_size = Column(BigInteger, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    files = relationship("DatasetFile", back_populates="dataset", cascade="all, delete-orphan")
    training_runs = relationship("TrainingRun", back_populates="dataset")


class DatasetFile(Base):
    __tablename__ = "dataset_files"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    dataset_id = Column(UUID(as_uuid=False), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(512), nullable=False)
    storage_path = Column(String(1024), nullable=False)
    file_size = Column(BigInteger, nullable=False, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    dataset = relationship("Dataset", back_populates="files")


class TrainingRun(Base):
    __tablename__ = "training_runs"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    model_id = Column(UUID(as_uuid=False), ForeignKey("models.id", ondelete="CASCADE"), nullable=False)
    dataset_id = Column(UUID(as_uuid=False), ForeignKey("datasets.id"), nullable=False)

    status = Column(String(32), nullable=False, default="queued")
    method = Column(String(32), nullable=False, default="qlora")

    epochs = Column(Integer, nullable=False)
    learning_rate = Column(Float, nullable=False)
    batch_size = Column(Integer, nullable=False)
    max_sequence_length = Column(Integer, nullable=False)

    progress = Column(Float, nullable=False, default=0.0)   # 0..100
    loss = Column(Float, nullable=True)
    current_epoch = Column(Integer, nullable=False, default=0)
    current_step = Column(Integer, nullable=False, default=0)
    total_steps = Column(Integer, nullable=False, default=0)

    is_mock = Column(Integer, nullable=False, default=1)  # 1 = simulated, 0 = real GPU training

    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    error = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    model = relationship("Model", back_populates="training_runs")
    dataset = relationship("Dataset", back_populates="training_runs")


class ModelVersion(Base):
    __tablename__ = "model_versions"

    id = Column(UUID(as_uuid=False), primary_key=True, default=gen_uuid)
    model_id = Column(UUID(as_uuid=False), ForeignKey("models.id", ondelete="CASCADE"), nullable=False)
    training_run_id = Column(UUID(as_uuid=False), ForeignKey("training_runs.id"), nullable=True)

    version = Column(String(16), nullable=False)   # "v1", "v2", ...
    base_model = Column(String(255), nullable=False)
    adapter_path = Column(String(1024), nullable=True)
    dataset_name = Column(String(255), nullable=True)
    status = Column(String(32), nullable=False, default="ready")

    created_at = Column(DateTime, default=datetime.utcnow)

    model = relationship("Model", back_populates="versions")
