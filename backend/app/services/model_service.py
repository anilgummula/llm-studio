from fastapi import UploadFile
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.db import models as db_models
from app.services.storage import get_storage, build_key, sanitize_filename

settings = get_settings()


class ValidationError(Exception):
    pass


def _validate_files(files: list[UploadFile]):
    if not files:
        raise ValidationError("At least one file is required.")
    for f in files:
        ext = "." + f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
        if ext not in settings.MODEL_FILE_EXTENSIONS:
            raise ValidationError(f"Unsupported file type: {f.filename}")


async def create_model(db: Session, name: str, base_model: str, files: list[UploadFile]) -> db_models.Model:
    name = name.strip()
    if not name:
        raise ValidationError("Model name is required.")
    _validate_files(files)

    model = db_models.Model(name=name, base_model=base_model, status="created")
    db.add(model)
    db.flush()  # assign model.id before we reference it in file keys

    storage = get_storage()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    for f in files:
        content = await f.read()
        if len(content) > max_bytes:
            raise ValidationError(f"{f.filename} exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit.")
        key = build_key("models", model.id, sanitize_filename(f.filename))
        storage.save(content, key)
        db.add(db_models.ModelFile(
            model_id=model.id,
            filename=sanitize_filename(f.filename),
            storage_path=key,
            file_size=len(content),
        ))

    db.commit()
    db.refresh(model)
    return model


def list_models(db: Session) -> list[db_models.Model]:
    return (
        db.query(db_models.Model)
        .options(joinedload(db_models.Model.files), joinedload(db_models.Model.versions))
        .order_by(db_models.Model.created_at.desc())
        .all()
    )


def get_model(db: Session, model_id: str) -> db_models.Model | None:
    return (
        db.query(db_models.Model)
        .options(joinedload(db_models.Model.files), joinedload(db_models.Model.versions))
        .filter(db_models.Model.id == model_id)
        .first()
    )


def delete_model(db: Session, model_id: str) -> bool:
    model = db.query(db_models.Model).filter(db_models.Model.id == model_id).first()
    if not model:
        return False
    storage = get_storage()
    for f in model.files:
        storage.delete(f.storage_path)
    db.delete(model)
    db.commit()
    return True
