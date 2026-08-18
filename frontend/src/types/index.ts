export type ModelStatus = "created" | "training" | "ready" | "failed";
export type TrainingStatus = "queued" | "training" | "completed" | "failed" | "cancelled";

export interface ModelFile {
  id: string;
  filename: string;
  file_size: number;
}

export interface ModelVersion {
  id: string;
  version: string;
  base_model: string;
  dataset_name: string | null;
  status: string;
  created_at: string;
}

export interface Model {
  id: string;
  name: string;
  base_model: string;
  status: ModelStatus;
  created_at: string;
  updated_at: string;
  files: ModelFile[];
  versions: ModelVersion[];
}

export interface DatasetFile {
  id: string;
  filename: string;
  file_size: number;
}

export interface Dataset {
  id: string;
  name: string;
  file_count: number;
  total_size: number;
  created_at: string;
  updated_at: string;
  files: DatasetFile[];
}

export interface TrainingRunCreate {
  model_id: string;
  dataset_id: string;
  method?: string;
  epochs?: number;
  learning_rate?: number;
  batch_size?: number;
  max_sequence_length?: number;
}

export interface TrainingRun {
  id: string;
  model_id: string;
  dataset_id: string;
  status: TrainingStatus;
  method: string;
  epochs: number;
  learning_rate: number;
  batch_size: number;
  max_sequence_length: number;
  progress: number;
  loss: number | null;
  current_epoch: number;
  current_step: number;
  total_steps: number;
  is_mock: number;
  started_at: string | null;
  completed_at: string | null;
  error: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface ApiError {
  error: string;
}

export const BASE_MODEL_OPTIONS = [
  "Qwen/Qwen2.5-1.5B",
  "Qwen/Qwen2.5-0.5B",
  "meta-llama/Llama-3.2-1B",
];
