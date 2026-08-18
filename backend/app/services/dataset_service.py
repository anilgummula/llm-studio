from fastapi import UploadFile
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.db import models as db_models
from app.services.storage import get_storage, build_key, sanitize_filename
from app.services.model_service import ValidationError

settings = get_settings()


def _validate_files(files: list[UploadFile]):
    if not files:
        raise ValidationError("At least one file is required.")
    for f in files:
        ext = "." + f.filename.rsplit(".", 1)[-1].lower() if "." in f.filename else ""
        if ext not in settings.DATASET_FILE_EXTENSIONS:
            raise ValidationError(f"Unsupported file type: {f.filename}")


async def create_dataset(db: Session, name: str, files: list[UploadFile]) -> db_models.Dataset:
    name = name.strip()
    if not name:
        raise ValidationError("Dataset name is required.")
    _validate_files(files)

    dataset = db_models.Dataset(name=name, file_count=0, total_size=0)
    db.add(dataset)
    db.flush()

    await _store_files(db, dataset, files)

    db.commit()
    db.refresh(dataset)
    return dataset


async def add_files(db: Session, dataset: db_models.Dataset, files: list[UploadFile]) -> db_models.Dataset:
    _validate_files(files)
    await _store_files(db, dataset, files)
    db.commit()
    db.refresh(dataset)
    return dataset


async def _store_files(db: Session, dataset: db_models.Dataset, files: list[UploadFile]):
    storage = get_storage()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    for f in files:
        content = await f.read()
        if len(content) > max_bytes:
            raise ValidationError(f"{f.filename} exceeds the {settings.MAX_UPLOAD_SIZE_MB}MB limit.")
        key = build_key("datasets", dataset.id, sanitize_filename(f.filename))
        storage.save(content, key)
        db.add(db_models.DatasetFile(
            dataset_id=dataset.id,
            filename=sanitize_filename(f.filename),
            storage_path=key,
            file_size=len(content),
        ))
        dataset.file_count += 1
        dataset.total_size += len(content)


def list_datasets(db: Session) -> list[db_models.Dataset]:
    return (
        db.query(db_models.Dataset)
        .options(joinedload(db_models.Dataset.files))
        .order_by(db_models.Dataset.created_at.desc())
        .all()
    )


def get_dataset(db: Session, dataset_id: str) -> db_models.Dataset | None:
    return (
        db.query(db_models.Dataset)
        .options(joinedload(db_models.Dataset.files))
        .filter(db_models.Dataset.id == dataset_id)
        .first()
    )


def delete_dataset(db: Session, dataset_id: str) -> bool:
    dataset = db.query(db_models.Dataset).filter(db_models.Dataset.id == dataset_id).first()
    if not dataset:
        return False
    storage = get_storage()
    for f in dataset.files:
        storage.delete(f.storage_path)
    db.delete(dataset)
    db.commit()
    return True
