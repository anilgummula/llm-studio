from typing import Iterator

from sqlalchemy.orm import Session

from app.db import models as db_models
from app.ml import inference as ml_inference


class InferenceError(Exception):
    pass


def get_chat_stream(db: Session, model_id: str, version_id: str | None, message: str) -> Iterator[str]:
    model = db.query(db_models.Model).filter(db_models.Model.id == model_id).first()
    if not model:
        raise InferenceError("Model not found.")

    if version_id:
        version = db.query(db_models.ModelVersion).filter(
            db_models.ModelVersion.id == version_id, db_models.ModelVersion.model_id == model_id,
        ).first()
    else:
        version = (
            db.query(db_models.ModelVersion)
            .filter(db_models.ModelVersion.model_id == model_id, db_models.ModelVersion.status == "ready")
            .order_by(db_models.ModelVersion.created_at.desc())
            .first()
        )

    if not version:
        raise InferenceError("This model has no trained version yet. Train it before running it.")

    if version.adapter_path is None:
        # Trained in mock mode — no real weights exist on disk.
        return ml_inference.mock_stream(message)

    return ml_inference.real_stream(model.base_model, _resolve_adapter_path(version.adapter_path), message)


def _resolve_adapter_path(storage_key: str) -> str:
    from app.services.storage import get_storage
    return get_storage().abs_path(storage_key)
