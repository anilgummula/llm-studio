"""
Storage abstraction.

Routes and services never touch the filesystem directly — they go through
this interface. That keeps `storage_path` values in the database as opaque
keys, so swapping LocalStorage for an S3Storage/AzureBlobStorage/R2Storage
implementation later doesn't require touching any calling code, and the
API never has to expose real filesystem paths to the client.
"""
import os
import re
import uuid
from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import get_settings

settings = get_settings()


def sanitize_filename(filename: str) -> str:
    """Strip directory components and any character that isn't safe on disk."""
    name = os.path.basename(filename)
    name = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    return name[:255] or "file"


class Storage(ABC):
    @abstractmethod
    def save(self, content: bytes, key: str) -> str:
        """Persist bytes under `key`, returning the storage_path to store in the DB."""

    @abstractmethod
    def read(self, storage_path: str) -> bytes:
        ...

    @abstractmethod
    def delete(self, storage_path: str) -> None:
        ...

    @abstractmethod
    def abs_path(self, storage_path: str) -> str:
        """Resolve a storage_path to a real filesystem path (used only inside ml/ trainer code)."""


class LocalStorage(Storage):
    def __init__(self, root: str):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)

    def _resolve(self, storage_path: str) -> Path:
        # storage_path is always relative and pre-sanitized — reject traversal defensively.
        p = (self.root / storage_path).resolve()
        if self.root.resolve() not in p.parents and p != self.root.resolve():
            raise ValueError("Invalid storage path")
        return p

    def save(self, content: bytes, key: str) -> str:
        full = self._resolve(key)
        full.parent.mkdir(parents=True, exist_ok=True)
        with open(full, "wb") as f:
            f.write(content)
        return key

    def read(self, storage_path: str) -> bytes:
        with open(self._resolve(storage_path), "rb") as f:
            return f.read()

    def delete(self, storage_path: str) -> None:
        p = self._resolve(storage_path)
        if p.exists():
            p.unlink()

    def abs_path(self, storage_path: str) -> str:
        return str(self._resolve(storage_path))


def build_key(*parts: str) -> str:
    """Namespace a stored file under a random id so same-named uploads never collide."""
    safe_parts = [sanitize_filename(p) for p in parts[:-1]] + [
        f"{uuid.uuid4().hex[:8]}_{sanitize_filename(parts[-1])}"
    ]
    return "/".join(safe_parts)


_storage: Storage | None = None


def get_storage() -> Storage:
    global _storage
    if _storage is None:
        _storage = LocalStorage(settings.STORAGE_PATH)
    return _storage
