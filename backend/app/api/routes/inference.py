import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.schemas import ChatRequest
from app.services import inference_service
from app.services.inference_service import InferenceError

router = APIRouter(prefix="/api/models", tags=["inference"])


def _sse_format(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@router.post("/{model_id}/chat")
def chat(model_id: str, payload: ChatRequest, db: Session = Depends(get_db)):
    try:
        stream = inference_service.get_chat_stream(db, model_id, payload.version_id, payload.message)
    except InferenceError as e:
        raise HTTPException(status_code=422, detail=str(e))

    def event_source():
        try:
            for token in stream:
                yield _sse_format("token", {"text": token})
            yield _sse_format("done", {})
        except Exception as exc:  # noqa: BLE001 — never leak a stack trace to the client
            yield _sse_format("error", {"message": "Generation failed. Please try again."})

    return StreamingResponse(event_source(), media_type="text/event-stream")
