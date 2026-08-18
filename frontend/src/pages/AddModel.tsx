import { useEffect, useState } from "react";
import { Card, FieldLabel, TextInput, Select, Button, StatusPill, ErrorBanner, PageHeader } from "../components/ui";
import { Dropzone, FileRow } from "../components/Dropzone";
import * as api from "../services/api";
import { BASE_MODEL_OPTIONS, type Model } from "../types";

export default function AddModel() {
  const [models, setModels] = useState<Model[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [name, setName] = useState("");
  const [base, setBase] = useState(BASE_MODEL_OPTIONS[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    api
      .listModels()
      .then(setModels)
      .catch(() => setModels([]))
      .finally(() => setLoadingList(false));
  };

  useEffect(refresh, []);

  const addFiles = (list: File[]) => setFiles((f) => [...f, ...list]);
  const canCreate = name.trim().length > 0 && files.length > 0 && !busy;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.createModel(name.trim(), base, files);
      setName("");
      setFiles([]);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create model.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Add a model" subtitle="Create a model from a base model and your files." />
      {error && <ErrorBanner message={error} />}

      <div className="flex max-w-[640px] flex-col gap-6">
        <div>
          <FieldLabel>Model name</FieldLabel>
          <TextInput value={name} onChange={setName} placeholder="My Python Model" />
        </div>

        <div>
          <FieldLabel>Base model</FieldLabel>
          <Select value={base} onChange={setBase} options={BASE_MODEL_OPTIONS.map((m) => ({ value: m, label: m }))} />
        </div>

        <div>
          <FieldLabel>Files</FieldLabel>
          <Dropzone onFiles={addFiles} hint=".py .js .ts .java .cpp .txt .md .json .jsonl .csv" />
        </div>

        {files.length > 0 && (
          <div>
            <FieldLabel>Uploaded files</FieldLabel>
            {files.map((f, i) => (
              <FileRow key={f.name + i} name={f.name} onRemove={() => setFiles((fs) => fs.filter((_, j) => j !== i))} />
            ))}
          </div>
        )}

        <div className="pt-2">
          <Button onClick={submit} disabled={!canCreate} loading={busy} full>
            {busy ? "Creating model..." : "Create Model"}
          </Button>
        </div>
      </div>

      <div className="mt-14">
        <FieldLabel upper>Your models</FieldLabel>
        {loadingList ? (
          <div className="py-4 text-sm text-muted">Loading...</div>
        ) : models.length === 0 ? (
          <div className="py-4 text-sm text-muted">No models yet.</div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {models.map((m) => (
              <Card key={m.id} className="flex items-center justify-between !p-4">
                <div className="min-w-0">
                  <div className="text-[15px] font-medium text-text">{m.name}</div>
                  <div className="mt-0.5 text-[13px] text-muted">
                    {m.base_model} &middot; {m.files.length} files
                  </div>
                </div>
                <StatusPill status={m.status} />
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
