import { useRef, useState } from "react";
import { Plus, Check, X } from "lucide-react";

export function Dropzone({
  onFiles,
  accept,
  hint,
}: {
  onFiles: (files: File[]) => void;
  accept?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        onFiles(Array.from(e.dataTransfer.files));
      }}
      className={`cursor-pointer rounded-[14px] border-[1.5px] border-dashed p-10 text-center transition-colors ${
        drag ? "border-accent bg-accent-dim" : "border-subtle"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <div className="mx-auto mb-3.5 flex h-10 w-10 items-center justify-center rounded-[10px] border border-subtle bg-card-2">
        <Plus size={18} className="text-text-secondary" />
      </div>
      <div className="mb-1 text-[15px] text-text">Drop files here</div>
      <div className="text-[13px] text-muted">or click to browse</div>
      {hint && <div className="mt-3.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function FileRow({ name, onRemove }: { name: string; onRemove?: () => void }) {
  return (
    <div className="mb-1.5 flex items-center justify-between rounded-lg bg-card-2 px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Check size={14} className="shrink-0 text-success" />
        <span className="truncate text-sm text-text">{name}</span>
      </div>
      {onRemove && (
        <button onClick={onRemove} className="shrink-0 rounded p-1">
          <X size={14} className="text-muted" />
        </button>
      )}
    </div>
  );
}
