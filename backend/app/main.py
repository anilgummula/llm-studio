import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.db.database import init_db
from app.api.routes import models, datasets, training, inference

logger = logging.getLogger("llmstudio")
settings = get_settings()

app = FastAPI(title="LLM Studio API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(models.router)
app.include_router(datasets.router)
app.include_router(training.router)
app.include_router(inference.router)


@app.on_event("startup")
def on_startup():
    init_db()


@app.get("/health")
def health():
    return {"status": "ok", "environment": settings.ENVIRONMENT, "mock_training": settings.USE_MOCK_TRAINING}


# --- Clean, user-facing error handling (spec section 36) -------------------
# Never leak stack traces or internal storage paths to the client.

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": "Something went wrong. Please try again."},
    )
