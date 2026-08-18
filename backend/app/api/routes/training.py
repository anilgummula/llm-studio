from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db import models as db_models
from app.db.database import get_db
from app.schemas.schemas import TrainingRunCreate, TrainingRunOut
from app.services import training_service

router = APIRouter(prefix="/api/training", tags=["training"])
settings = get_settings()


@router.post("", response_model=TrainingRunOut, status_code=201)
def start_training(payload: TrainingRunCreate, db: Session = Depends(get_db)):
    model = db.query(db_models.Model).filter(db_models.Model.id == payload.model_id).first()
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")
    if model.status == "training":
        raise HTTPException(status_code=409, detail="This model is already training.")

    dataset = db.query(db_models.Dataset).filter(db_models.Dataset.id == payload.dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found.")
    if dataset.file_count == 0:
        raise HTTPException(status_code=422, detail="The selected dataset has no files.")

    run = db_models.TrainingRun(
        model_id=model.id,
        dataset_id=dataset.id,
        status="queued",
        method=payload.method,
        epochs=payload.epochs,
        learning_rate=payload.learning_rate,
        batch_size=payload.batch_size,
        max_sequence_length=payload.max_sequence_length,
        total_steps=0,
        is_mock=1 if settings.USE_MOCK_TRAINING else 0,
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    training_service.enqueue_training(run.id)
    return run


@router.get("/{run_id}", response_model=TrainingRunOut)
def get_training(run_id: str, db: Session = Depends(get_db)):
    run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Training run not found.")
    return run


@router.post("/{run_id}/cancel", response_model=TrainingRunOut)
def cancel_training(run_id: str, db: Session = Depends(get_db)):
    if not training_service.cancel_training(db, run_id):
        raise HTTPException(status_code=409, detail="This training run can no longer be cancelled.")
    run = db.query(db_models.TrainingRun).filter(db_models.TrainingRun.id == run_id).first()
    return run
