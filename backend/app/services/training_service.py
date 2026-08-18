from datetime import datetime

import redis
from rq import Queue
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db import models as db_models
from app.db.database import SessionLocal
from app.services.storage import get_storage
from app.ml import tokenizer as ml_tokenizer
from app.ml import trainer as ml_trainer

settings = get_settings()

_redis_conn = None
_queue = None


def get_queue() -> Queue:
    global _redis_conn, _queue
    if _queue is None:
        _redis_conn = redis.from_url(settings.REDIS_URL)
        _queue = Queue("training", connection=_redis_conn)
    return _queue


def enqueue_training(run_id: str):
    """Called from the API process — hands the run off to a worker and returns immediately."""
    get_queue().enqueue("app.services.training_service.run_training_job", run_id, job_timeout=60 * 60 * 6)


def _next_version_label(db: Session, model_id: str) -> str:
    count = db.query(db_models.ModelVersion).filter(db_models.ModelVersion.model_id == model_id).count()
    return f"v{count + 1}"


def _cancel_check_factory(run_id: str):
    def check() -> bool:
        db = SessionLocal()
        try:
            run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
            return bool(run and run.status == "cancelled")
        finally:
            db.close()
    return check


def run_training_job(run_id: str):
    """
    Executed inside the RQ worker process (see app/worker.py) — NOT inside
    the FastAPI request/response cycle. Owns its own DB session because it
    runs in a separate process from the API.
    """
    db = SessionLocal()
    storage = get_storage()
    try:
        run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
        if not run or run.status == "cancelled":
            return

        model = db.query(db_models.Model).filter(db_models.Model.id == run.model_id).first()
        dataset = db.query(db_models.Dataset).filter(db_models.Dataset.id == run.dataset_id).first()
        if not model or not dataset:
            run.status = "failed"
            run.error = "Model or dataset no longer exists."
            db.commit()
            return

        run.status = "training"
        run.started_at = datetime.utcnow()
        model.status = "training"
        db.commit()

        use_mock = bool(settings.USE_MOCK_TRAINING)
        run.is_mock = 1 if use_mock else 0
        db.commit()

        cancel_check = _cancel_check_factory(run_id)

        def on_progress(epoch, step, total_steps, loss, gpu_pct):
            # Re-fetch inside a short-lived state update so long training
            # loops don't hold a single stale session/transaction open.
            run.current_epoch = epoch
            run.current_step = step
            run.total_steps = total_steps
            run.loss = loss
            run.progress = min(100.0, round((step / total_steps) * 100, 2)) if total_steps else 0.0
            db.commit()

        version_label = _next_version_label(db, model.id)
        adapter_dir_key = f"models/{model.id}/{version_label}/adapter"

        if use_mock:
            dataset_files = db.query(db_models.DatasetFile).filter(
                db_models.DatasetFile.dataset_id == dataset.id
            ).count()
            run_mock = True
            ml_trainer.run_mock_training(
                epochs=run.epochs, dataset_chunks=max(1, dataset_files),
                on_progress=on_progress, cancel_check=cancel_check,
            )
            adapter_path = None  # no real weights on disk in mock mode
        else:
            files = []
            for f in dataset.files:
                files.append((f.filename, storage.read(f.storage_path)))
            chunks = ml_tokenizer.build_chunks(files, max_chars=run.max_sequence_length * 3)

            output_dir = storage.abs_path(adapter_dir_key)
            ml_trainer.run_qlora_training(
                base_model=model.base_model,
                dataset_chunks=chunks,
                output_dir=output_dir,
                epochs=run.epochs,
                learning_rate=run.learning_rate,
                batch_size=run.batch_size,
                max_sequence_length=run.max_sequence_length,
                on_progress=on_progress,
                cancel_check=cancel_check,
            )
            adapter_path = adapter_dir_key

        db.refresh(run)
        if run.status == "cancelled":
            model.status = "created"
            db.commit()
            return

        run.status = "completed"
        run.progress = 100.0
        run.completed_at = datetime.utcnow()

        version = db_models.ModelVersion(
            model_id=model.id,
            training_run_id=run.id,
            version=version_label,
            base_model=model.base_model,
            adapter_path=adapter_path,
            dataset_name=dataset.name,
            status="ready",
        )
        db.add(version)
        model.status = "ready"
        db.commit()

    except Exception as exc:  # noqa: BLE001 — training jobs must never crash the worker silently
        db.rollback()
        run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
        if run:
            run.status = "failed"
            run.error = str(exc)[:2000]
            model = db.query(db_models.Model).filter(db_models.Model.id == run.model_id).first()
            if model:
                model.status = "failed"
            db.commit()
    finally:
        db.close()


def cancel_training(db: Session, run_id: str) -> bool:
    run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
    if not run or run.status not in ("queued", "training"):
        return False
    run.status = "cancelled"
    db.commit()
    return True
