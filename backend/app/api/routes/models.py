from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.schemas import ModelOut
from app.services import model_service
from app.services.model_service import ValidationError

router = APIRouter(prefix="/api/models", tags=["models"])


@router.post("", response_model=ModelOut, status_code=201)
async def create_model(
    name: str = Form(...),
    base_model: str = Form(...),
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
):
    try:
        model = await model_service.create_model(db, name, base_model, files)
    except ValidationError as e:
        raise HTTPException(status_code=422, detail=str(e))
    return model


@router.get("", response_model=list[ModelOut])
def list_models(db: Session = Depends(get_db)):
    return model_service.list_models(db)


@router.get("/{model_id}", response_model=ModelOut)
def get_model(model_id: str, db: Session = Depends(get_db)):
    model = model_service.get_model(db, model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found.")
    return model


@router.delete("/{model_id}", status_code=204)
def delete_model(model_id: str, db: Session = Depends(get_db)):
    if not model_service.delete_model(db, model_id):
        raise HTTPException(status_code=404, detail="Model not found.")
