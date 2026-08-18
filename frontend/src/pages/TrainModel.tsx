import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Card, FieldLabel, TextInput, Select, Button, PageHeader, ErrorBanner } from "../components/ui";
import * as api from "../services/api";
import type { Dataset, Model, TrainingRun } from "../types";

function TrainingProgress({
  run,
  onCancel,
  onDone,
  onRun,
}: {
  run: TrainingRun;
  onCancel: () => void;
  onDone: () => void;
  onRun: () => void;
}) {
  const finished = run.status === "completed";
  const failed = run.status === "failed";
  const cancelled = run.status === "cancelled";

  return (
    <div className="mx-auto mt-10 max-w-[520px]">
      <div className="mb-10 text-center">
        <div className="mb-2.5 text-[22px] font-semibold text-text">
          {finished ? "Training complete" : failed ? "Training failed" : cancelled ? "Training cancelled" : "Training in progress"}
        </div>
        <div
          className={`inline-flex items-center gap-2 text-[13px] ${
            finished ? "text-success" : failed || cancelled ? "text-danger" : "text-warning"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {run.status[0].toUpperCase() + run.status.slice(1)}
          {run.is_mock === 1 && !finished && !failed && " (simulated)"}
        </div>
      </div>

      {failed && run.error && <ErrorBanner message={run.error} />}

      <div className="mb-3.5 text-center text-[40px] font-semibold text-text">{Math.round(run.progress)}%</div>
      <div className="mb-9 h-2 overflow-hidden rounded-full bg-card-2">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${run.progress}%` }}
        />
      </div>

      <div className="mb-10 grid grid-cols-2 gap-4">
        {[
          ["Epoch", `${run.current_epoch} / ${run.epochs}`],
          ["Loss", run.loss !== null ? run.loss.toFixed(3) : "—"],
          ["Steps", `${run.current_step.toLocaleString()} / ${run.total_steps.toLocaleString()}`],
          ["Method", run.method.toUpperCase()],
        ].map(([k, v]) => (
          <Card key={k} className="!p-[18px]">
            <div className="mb-1.5 text-xs uppercase tracking-wider text-muted">{k}</div>
            <div className="text-xl font-semibold text-text">{v}</div>
          </Card>
        ))}
      </div>

      {run.status === "queued" || run.status === "training" ? (
        <Button variant="danger" full onClick={onCancel}>
          Cancel Training
        </Button>
      ) : (
        <div className="flex gap-2.5">
          <Button variant="secondary" full onClick={onDone}>
            Train another
          </Button>
          {finished && (
            <Button full onClick={onRun}>
              Run this model
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrainModel() {
  const navigate = useNavigate();
  const [models, setModels] = useState<Model[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [modelId, setModelId] = useState("");
  const [datasetId, setDatasetId] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [epochs, setEpochs] = useState(3);
  const [lr, setLr] = useState(0.00002);
  const [batch, setBatch] = useState(4);
  const [maxLen, setMaxLen] = useState(2048);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [run, setRun] = useState<TrainingRun | null>(null);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    api.listModels().then(setModels).catch(() => setModels([]));
    api.listDatasets().then(setDatasets).catch(() => setDatasets([]));
  }, []);

  useEffect(() => {
    if (!run || run.status === "completed" || run.status === "failed" || run.status === "cancelled") {
      if (pollRef.current) window.clearInterval(pollRef.current);
      return;
    }
    pollRef.current = window.setInterval(async () => {
      try {
        const updated = await api.getTrainingRun(run.id);
        setRun(updated);
      } catch {
        /* transient poll failure — try again next tick */
      }
    }, 1200);
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [run?.id, run?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const trainable = models.filter((m) => m.status !== "training");
  const canStart = modelId && datasetId && !starting;

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const created = await api.startTraining({
        model_id: modelId,
        dataset_id: datasetId,
        method: "qlora",
        epochs,
        learning_rate: lr,
        batch_size: batch,
        max_sequence_length: maxLen,
      });
      setRun(created);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start training.");
    } finally {
      setStarting(false);
    }
  };

  const cancel = async () => {
    if (!run) return;
    try {
      const updated = await api.cancelTraining(run.id);
      setRun(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to cancel training.");
    }
  };

  if (run) {
    return (
      <TrainingProgress
        run={run}
        onCancel={cancel}
        onDone={() => {
          setRun(null);
          setModelId("");
          setDatasetId("");
          api.listModels().then(setModels);
        }}
        onRun={() => navigate("/run-model")}
      />
    );
  }

  return (
    <div>
      <PageHeader title="Train a model" subtitle="Teach your model using one of your saved datasets." />
      {error && <ErrorBanner message={error} />}

      <div className="flex max-w-[640px] flex-col gap-6">
        <div>
          <FieldLabel upper>Model</FieldLabel>
          <Select
            value={modelId}
            onChange={setModelId}
            placeholder={trainable.length ? "Select a model" : "No models yet — add one first"}
            options={trainable.map((m) => ({ value: m.id, label: m.name }))}
          />
        </div>

        <div>
          <FieldLabel upper>Dataset</FieldLabel>
          <Select
            value={datasetId}
            onChange={setDatasetId}
            placeholder={datasets.length ? "Select a dataset" : "No datasets yet — add one first"}
            options={datasets.map((d) => ({ value: d.id, label: d.name }))}
          />
        </div>

        <div>
          <FieldLabel upper>Training method</FieldLabel>
          <Select value="qlora" onChange={() => {}} options={[{ value: "qlora", label: "QLoRA" }]} />
        </div>

        <div>
          <button
            onClick={() => setAdvanced((a) => !a)}
            className="flex items-center gap-1.5 text-sm text-text-secondary"
          >
            Advanced options
            <ChevronDown size={14} className={advanced ? "rotate-180 transition-transform" : "transition-transform"} />
          </button>

          {advanced && (
            <div className="mt-4.5 grid grid-cols-2 gap-4">
              <div>
                <FieldLabel>Epochs</FieldLabel>
                <TextInput type="number" value={String(epochs)} onChange={(v) => setEpochs(Number(v))} />
              </div>
              <div>
                <FieldLabel>Learning rate</FieldLabel>
                <TextInput type="number" step="0.00001" value={String(lr)} onChange={(v) => setLr(Number(v))} />
              </div>
              <div>
                <FieldLabel>Batch size</FieldLabel>
                <TextInput type="number" value={String(batch)} onChange={(v) => setBatch(Number(v))} />
              </div>
              <div>
                <FieldLabel>Max sequence length</FieldLabel>
                <TextInput type="number" value={String(maxLen)} onChange={(v) => setMaxLen(Number(v))} />
              </div>
            </div>
          )}
        </div>

        <Button onClick={start} disabled={!canStart} loading={starting} full>
          {starting ? "Starting training..." : "Start Training"}
        </Button>
      </div>
    </div>
  );
}
