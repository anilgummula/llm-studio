# LLM Studio

Full stack: Vite + React 19 + TypeScript + Tailwind CSS v4 frontend, talking
to a FastAPI + PostgreSQL + Redis/RQ backend that runs QLoRA fine-tuning
jobs (real on a GPU box, simulated everywhere else) and streams chat
inference back over SSE.

```
llmstudio/
├── docker-compose.yml     # postgres, redis, backend, worker, frontend
├── backend/               # FastAPI API + Redis worker + ml/ training+inference
├── frontend/              # Vite + React 19 + TS + Tailwind v4
└── storage/               # uploaded files + trained adapters (bind-mounted)
```

## Run everything

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000 (docs at `/docs`)
- Health check: `curl http://localhost:8000/health`

This brings up Postgres, Redis, the API, a CPU worker that **simulates**
training (`USE_MOCK_TRAINING=true`, the default — no GPU needed), and the
Vite dev server. The whole product flow works end-to-end out of the box:
Add Model → Datasets → Train Model (watch live progress) → Run Model (chat).

## Real QLoRA training on a GPU VM

See `backend/README.md` (copied here as `BACKEND.md`) for the full
explanation. Short version: set `USE_MOCK_TRAINING=false`, uncomment the
`gpu-worker` service in `docker-compose.yml`, stop the CPU `worker`
service, and run `docker compose up --build gpu-worker` on a CUDA machine
with `nvidia-container-toolkit` installed.

## Frontend stack

- **Vite 6** + **React 19** + **TypeScript 5.7**
- **Tailwind CSS v4** via `@tailwindcss/vite` (CSS-native `@theme` config in
  `src/index.css` — no `tailwind.config.js` needed)
- **react-router-dom v7** for routing (`/`, `/add-model`, `/train-model`,
  `/run-model`, `/datasets`)
- **lucide-react** icons
- Mobile-first: a top bar + slide-in drawer under `md:` breakpoint, a
  persistent sidebar above it — same layout/behavior as the original UI,
  now driven by real routes instead of local view state.

`src/services/api.ts` is the only place that talks to the backend:
multipart uploads for Add Model / Datasets, JSON POST + polling for
training runs, and a hand-rolled SSE reader (`fetch` + `ReadableStream`,
since `EventSource` doesn't support POST bodies) for chat streaming.

Local dev without Docker:

```bash
cd frontend
npm install
npm run dev
```

Requires the backend running separately (`docker compose up postgres redis backend worker`
from the repo root, or `uvicorn app.main:app --reload` inside `backend/`
with Postgres/Redis reachable).

## Notes

- `VITE_API_URL` in `frontend/.env` controls which backend the UI talks to
  — point it at your VM's address if the frontend isn't running on the
  same host.
- `CORS_ORIGINS` in `backend/.env` must include the frontend's origin (the
  compose file already sets this to `http://localhost:5173`).
- The frontend's Dockerfile runs the **Vite dev server**, matching how the
  rest of this stack is meant to run on a VM. For a real deployment, build
  a static bundle (`npm run build`) and serve `dist/` from nginx instead.
