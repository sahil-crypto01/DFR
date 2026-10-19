import hashlib
import time
from pathlib import Path


def hash_file(file_path, retries=3, delay=0.1):
    """
    Compute SHA-256 hash of a file's contents safely with retries for transient locks.
    Returns None if the file does not exist, is a directory, or cannot be read.
    """
    if not file_path:
        return None

    try:
        path = Path(file_path)
        if not path.is_file():
            return None
    except Exception:
        return None

    for attempt in range(retries):
        try:
            hasher = hashlib.sha256()
            with open(path, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    hasher.update(chunk)
            return hasher.hexdigest()
        except (PermissionError, OSError):
            if attempt < retries - 1:
                time.sleep(delay)
            else:
                return None
    return None


def generate_sha256(target):
    """
    Compute SHA-256 hash. If target is an existing file, hash its contents.
    Otherwise hash the string/bytes representation.
    """
    if isinstance(target, (str, Path)):
        try:
            p = Path(target)
            if p.is_file():
                file_hash = hash_file(p)
                if file_hash:
                    return file_hash
        except Exception:
            pass

    if isinstance(target, str):
        return hashlib.sha256(target.encode("utf-8")).hexdigest()
    elif isinstance(target, bytes):
        return hashlib.sha256(target).hexdigest()
    else:
        return hashlib.sha256(str(target).encode("utf-8")).hexdigest()
    