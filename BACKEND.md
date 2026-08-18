# LLM Studio — Backend

FastAPI + PostgreSQL + Redis + RQ backend implementing the API in the
product spec: models, datasets, training runs, model versions, and
streaming chat inference.

Matches `LLM_Studio_README.md` sections 28–36 (backend stack, DB schema,
API, training job architecture, storage, Docker, error handling).

## Run it (no GPU required)

```bash
cd llmstudio-backend
cp backend/.env.example backend/.env
docker compose up --build
```

This starts: `postgres`, `redis`, `backend` (FastAPI on :8000), and `worker`
(a CPU-only worker that **simulates** training so the whole flow — create
model → create dataset → train → get a version → chat — works end-to-end
with no GPU). Check it's alive:

```bash
curl http://localhost:8000/health
# {"status":"ok","environment":"development","mock_training":true}
```

Interactive API docs: `http://localhost:8000/docs`

## Enabling real QLoRA training (GPU VM)

Mock and real training are explicitly separate, per the spec — the code
path never silently fakes it.

1. On a CUDA-capable VM, set `USE_MOCK_TRAINING=false` in `backend/.env`.
2. Uncomment the `gpu-worker` service in `docker-compose.yml` (requires
   `nvidia-container-toolkit` on the host) and stop/remove the CPU `worker`
   service so only one worker consumes the training queue.
3. `docker compose up --build gpu-worker` (alongside postgres/redis/backend).

The GPU worker installs `requirements-gpu.txt` (torch, transformers, peft,
bitsandbytes, accelerate, datasets) and runs real 4-bit QLoRA fine-tuning
in `app/ml/trainer.py::run_qlora_training`, saving the LoRA adapter under
`storage/models/{model_id}/{version}/adapter/`. Inference in
`app/ml/inference.py::real_stream` loads the base model + that adapter and
streams tokens back over SSE. If a model version has no adapter on disk
(i.e. it was trained in mock mode), chat automatically falls back to the
mock streaming responder — real and simulated versions are never confused,
they're just distinguished by `model_versions.adapter_path` being null or not.

## Database migrations

Tables are also auto-created on API startup for convenience
(`init_db()`), but for anything beyond local dev, use Alembic:

```bash
cd backend
pip install -r requirements.txt
alembic upgrade head          # applies migrations/versions/0001_init.py
alembic revision --autogenerate -m "add x"   # for future schema changes
```

## API surface

```
POST   /api/models                    multipart: name, base_model, files[]
GET    /api/models
GET    /api/models/{id}
DELETE /api/models/{id}

POST   /api/datasets                  multipart: name, files[]
GET    /api/datasets
GET    /api/datasets/{id}
POST   /api/datasets/{id}/files       multipart: files[]
DELETE /api/datasets/{id}

POST   /api/training                  {model_id, dataset_id, method, epochs, learning_rate, batch_size, max_sequence_length}
GET    /api/training/{id}             poll for status/progress/loss
POST   /api/training/{id}/cancel

POST   /api/models/{id}/chat          {message, version_id?}  -> text/event-stream (SSE, event: token / done / error)
```

## Try the full workflow with curl

```bash
API=http://localhost:8000

# 1. Add a model
MODEL_ID=$(curl -s -F name="My Python Model" -F base_model="Qwen/Qwen2.5-1.5B" \
  -F files=@main.py $API/api/models | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")

# 2. Create a dataset
DATASET_ID=$(curl -s -F name="Python Knowledge" \
  -F files=@main.py $API/api/datasets | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")

# 3. Start training
RUN_ID=$(curl -s -X POST $API/api/training \
  -H "Content-Type: application/json" \
  -d "{\"model_id\":\"$MODEL_ID\",\"dataset_id\":\"$DATASET_ID\"}" \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")

# 4. Poll progress
curl -s $API/api/training/$RUN_ID | python3 -m json.tool

# 5. Once model status is "ready" (GET /api/models/$MODEL_ID), chat with it
curl -N -X POST $API/api/models/$MODEL_ID/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Explain this Python code."}'
```

## Connecting the frontend

The interactive UI delivered earlier (mobile-first, dark theme, matches
the design spec) currently runs on in-memory mock state so it works
standalone in chat. To wire it to this real backend:

- Scaffold the Vite/React/TS project per spec section 26–27
  (`npm create vite@latest frontend -- --template react-ts`), add
  Tailwind + shadcn/ui + lucide-react, and port the page components over.
- Add a small `services/api.ts` that calls the endpoints above instead of
  updating local state (e.g. `POST /api/models` as `FormData` for Add
  Model, `EventSource`/`fetch` + `ReadableStream` for the chat SSE).
- Set `VITE_API_URL` to point at this backend, and add that origin to
  `CORS_ORIGINS` in `backend/.env`.
- Uncomment the `frontend` service in `docker-compose.yml` once that
  project exists, so `docker compose up` runs the whole stack together.

## Security notes implemented

- File extension allowlists for model files vs dataset files, size limits,
  filename sanitization (`app/services/storage.py`).
- Storage is an interface (`Storage` ABC) — routes and services only ever
  see opaque `storage_path` keys, never real filesystem paths, so it's a
  drop-in swap to S3 / Azure Blob / R2 later.
- Uploaded `.py`/`.js`/`.java`/etc. files are only ever read as bytes/text
  for training data — nothing in this codebase executes them.
- Global exception handlers return clean JSON (`{"error": "..."}`) and log
  full tracebacks server-side only — nothing is exposed to the client.

## What's intentionally out of scope (per spec section 43)

Auth, multi-tenancy, billing, teams, RAG/vector DB, distributed training,
Kubernetes — none of that is implemented, matching "Do NOT Implement Yet."
