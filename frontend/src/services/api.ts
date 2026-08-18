import type { Model, Dataset, TrainingRun, TrainingRunCreate } from "../types";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // response wasn't JSON — keep the generic message
    }
    throw new ApiClientError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

/* ------------------------------- Models ------------------------------- */

export async function createModel(name: string, baseModel: string, files: File[]): Promise<Model> {
  const form = new FormData();
  form.append("name", name);
  form.append("base_model", baseModel);
  files.forEach((f) => form.append("files", f));
  const res = await fetch(`${API_URL}/api/models`, { method: "POST", body: form });
  return handle<Model>(res);
}

export async function listModels(): Promise<Model[]> {
  const res = await fetch(`${API_URL}/api/models`);
  return handle<Model[]>(res);
}

export async function getModel(id: string): Promise<Model> {
  const res = await fetch(`${API_URL}/api/models/${id}`);
  return handle<Model>(res);
}

export async function deleteModel(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/models/${id}`, { method: "DELETE" });
  return handle<void>(res);
}

/* ------------------------------ Datasets ------------------------------ */

export async function createDataset(name: string, files: File[]): Promise<Dataset> {
  const form = new FormData();
  form.append("name", name);
  files.forEach((f) => form.append("files", f));
  const res = await fetch(`${API_URL}/api/datasets`, { method: "POST", body: form });
  return handle<Dataset>(res);
}

export async function listDatasets(): Promise<Dataset[]> {
  const res = await fetch(`${API_URL}/api/datasets`);
  return handle<Dataset[]>(res);
}

export async function getDataset(id: string): Promise<Dataset> {
  const res = await fetch(`${API_URL}/api/datasets/${id}`);
  return handle<Dataset>(res);
}

export async function addDatasetFiles(id: string, files: File[]): Promise<Dataset> {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  const res = await fetch(`${API_URL}/api/datasets/${id}/files`, { method: "POST", body: form });
  return handle<Dataset>(res);
}

export async function deleteDataset(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/api/datasets/${id}`, { method: "DELETE" });
  return handle<void>(res);
}

/* ------------------------------ Training ------------------------------ */

export async function startTraining(payload: TrainingRunCreate): Promise<TrainingRun> {
  const res = await fetch(`${API_URL}/api/training`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handle<TrainingRun>(res);
}

export async function getTrainingRun(id: string): Promise<TrainingRun> {
  const res = await fetch(`${API_URL}/api/training/${id}`);
  return handle<TrainingRun>(res);
}

export async function cancelTraining(id: string): Promise<TrainingRun> {
  const res = await fetch(`${API_URL}/api/training/${id}/cancel`, { method: "POST" });
  return handle<TrainingRun>(res);
}

/* ------------------------------ Inference ------------------------------ */

export interface ChatStreamHandlers {
  onToken: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

/**
 * Streams a chat response over SSE. fetch's ReadableStream doesn't parse
 * SSE framing for us, so this reads raw chunks and splits on the blank-line
 * event boundary itself.
 */
export async function streamChat(
  modelId: string,
  message: string,
  versionId: string | null,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${API_URL}/api/models/${modelId}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, version_id: versionId }),
    signal,
  });

  if (!res.ok || !res.body) {
    let msg = `Chat request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      /* ignore */
    }
    handlers.onError(msg);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";

      for (const raw of events) {
        const lines = raw.split("\n");
        let event = "message";
        let data = "";
        for (const line of lines) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          if (line.startsWith("data:")) data = line.slice(5).trim();
        }
        if (!data) continue;
        const parsed = JSON.parse(data);

        if (event === "token") handlers.onToken(parsed.text as string);
        else if (event === "done") handlers.onDone();
        else if (event === "error") handlers.onError(parsed.message ?? "Generation failed.");
      }
    }
    handlers.onDone();
  } catch (err) {
    if ((err as Error).name !== "AbortError") {
      handlers.onError("Connection to the model was interrupted.");
    }
  }
}

export { ApiClientError };
