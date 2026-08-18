"""
Turns raw dataset files into plain-text training chunks.

Kept deliberately simple for the MVP: every supported file type is reduced
to UTF-8 text, concatenated, and split into windows sized for the model's
max_sequence_length (measured in characters as a cheap proxy — the real
tokenizer re-tokenizes and truncates per-window at train time anyway).
"""
import json

TEXT_EXTENSIONS = {".txt", ".md", ".py", ".js", ".ts", ".java", ".cpp", ".csv"}


def extract_text(filename: str, content: bytes) -> str:
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext in TEXT_EXTENSIONS:
        return content.decode("utf-8", errors="ignore")

    if ext == ".json":
        try:
            data = json.loads(content.decode("utf-8", errors="ignore"))
            return json.dumps(data, indent=2)
        except json.JSONDecodeError:
            return content.decode("utf-8", errors="ignore")

    if ext == ".jsonl":
        lines = content.decode("utf-8", errors="ignore").splitlines()
        out = []
        for line in lines:
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
                # Common SFT shapes: {"prompt":..,"completion":..} or {"text":..}
                if "text" in obj:
                    out.append(str(obj["text"]))
                elif "prompt" in obj and "completion" in obj:
                    out.append(f"{obj['prompt']}\n{obj['completion']}")
                else:
                    out.append(json.dumps(obj))
            except json.JSONDecodeError:
                out.append(line)
        return "\n\n".join(out)

    if ext == ".pdf":
        # Best-effort text extraction; falls back to empty string if the
        # optional pypdf dependency isn't installed.
        try:
            from io import BytesIO
            from pypdf import PdfReader
            reader = PdfReader(BytesIO(content))
            return "\n".join((page.extract_text() or "") for page in reader.pages)
        except Exception:
            return ""

    return ""


def build_chunks(files: list[tuple[str, bytes]], max_chars: int) -> list[str]:
    """Concatenate all dataset files and split into ~max_chars windows."""
    full_text = "\n\n".join(extract_text(name, content) for name, content in files)
    full_text = full_text.strip()
    if not full_text:
        return []

    chunks = []
    for i in range(0, len(full_text), max_chars):
        chunk = full_text[i:i + max_chars].strip()
        if chunk:
            chunks.append(chunk)
    return chunks
