import { useEffect, useState } from "react";
import { ChevronRight, MoreHorizontal, LayoutGrid, FileText, Trash2, Plus } from "lucide-react";
import {
  Card, FieldLabel, TextInput, Button, ErrorBanner, PageHeader, EmptyState,
} from "../components/ui";
import { Dropzone, FileRow } from "../components/Dropzone";
import * as api from "../services/api";
import type { Dataset } from "../types";

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function NewDatasetView({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (list: File[]) => setFiles((f) => [...f, ...list]);
  const canSave = name.trim().length > 0 && files.length > 0 && !busy;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.createDataset(name.trim(), files);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create dataset.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button onClick={onCancel} className="mb-5 flex items-center gap-1 text-sm text-text-secondary">
        <ChevronRight size={14} className="rotate-180" /> Datasets
      </button>
      <PageHeader title="New Dataset" />
      {error && <ErrorBanner message={error} />}
      <div className="flex max-w-[640px] flex-col gap-6">
        <div>
          <FieldLabel>Dataset name</FieldLabel>
          <TextInput value={name} onChange={setName} placeholder="Python Knowledge" />
        </div>
        <div>
          <FieldLabel>Upload files</FieldLabel>
          <Dropzone onFiles={addFiles} hint=".txt .md .csv .json .jsonl .py .js .ts .java .cpp .pdf" />
        </div>
        {files.length > 0 && (
          <div>
            <FieldLabel>Files</FieldLabel>
            {files.map((f, i) => (
              <FileRow key={f.name + i} name={f.name} onRemove={() => setFiles((fs) => fs.filter((_, j) => j !== i))} />
            ))}
          </div>
        )}
        <Button onClick={save} disabled={!canSave} loading={busy} full>
          {busy ? "Saving dataset..." : "Save Dataset"}
        </Button>
      </div>
    </div>
  );
}

function DatasetDetailView({ id, onBack, onDeleted }: { id: string; onBack: () => void; onDeleted: () => void }) {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getDataset(id).then(setDataset).catch((e) => setError(e.message));
  }, [id]);

  const remove = async () => {
    try {
      await api.deleteDataset(id);
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete dataset.");
    }
  };

  if (error) return <ErrorBanner message={error} />;
  if (!dataset) return <div className="py-10 text-center text-sm text-muted">Loading...</div>;

  return (
    <div>
      <button onClick={onBack} className="mb-5 flex items-center gap-1 text-sm text-text-secondary">
        <ChevronRight size={14} className="rotate-180" /> Datasets
      </button>
      <PageHeader title={dataset.name} />

      <div className="mb-8 flex flex-wrap gap-8">
        <div>
          <div className="text-[22px] font-semibold text-text">{dataset.file_count}</div>
          <div className="text-[13px] text-muted">files</div>
        </div>
        <div>
          <div className="text-[22px] font-semibold text-text">{formatBytes(dataset.total_size)}</div>
          <div className="text-[13px] text-muted">total size</div>
        </div>
      </div>

      <div className="mb-6 border-t border-subtle pt-6">
        <FieldLabel upper>Files</FieldLabel>
        {dataset.files.map((f) => (
          <div key={f.id} className="flex items-center gap-2.5 py-2 text-sm text-text-secondary">
            <FileText size={14} className="text-muted" /> {f.filename}
          </div>
        ))}
      </div>

      <div className="mb-8 border-t border-subtle pt-6">
        <FieldLabel upper>Created</FieldLabel>
        <div className="text-sm text-text-secondary">{formatDate(dataset.created_at)}</div>
      </div>

      <Button variant="danger" icon={Trash2} onClick={remove}>
        Delete dataset
      </Button>
    </div>
  );
}

function DatasetListView({ onNew, onOpen }: { onNew: () => void; onOpen: (id: string) => void }) {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listDatasets()
      .then(setDatasets)
      .catch(() => setDatasets([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Datasets" subtitle="Upload and manage your training data." />
        <Button icon={Plus} onClick={onNew}>
          New Dataset
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-muted">Loading...</div>
      ) : datasets.length === 0 ? (
        <EmptyState text="No datasets yet." sub="Upload your first dataset." cta="New Dataset" onCta={onNew} />
      ) : (
        <div className="flex flex-col gap-3">
          {datasets.map((d) => (
            <Card key={d.id} className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-subtle bg-card-2">
                  <LayoutGrid size={16} className="text-accent" />
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-medium text-text">{d.name}</div>
                  <div className="mt-0.5 text-[13px] text-muted">
                    {d.file_count} files &middot; {formatBytes(d.total_size)} &middot; Created {formatDate(d.created_at)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => onOpen(d.id)}>
                  Open
                </Button>
                <button className="rounded p-1.5">
                  <MoreHorizontal size={16} className="text-muted" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Datasets() {
  const [view, setView] = useState<{ mode: "list" } | { mode: "new" } | { mode: "detail"; id: string }>({
    mode: "list",
  });

  if (view.mode === "new") {
    return <NewDatasetView onDone={() => setView({ mode: "list" })} onCancel={() => setView({ mode: "list" })} />;
  }
  if (view.mode === "detail") {
    return (
      <DatasetDetailView
        id={view.id}
        onBack={() => setView({ mode: "list" })}
        onDeleted={() => setView({ mode: "list" })}
      />
    );
  }
  return (
    <DatasetListView onNew={() => setView({ mode: "new" })} onOpen={(id) => setView({ mode: "detail", id })} />
  );
}
