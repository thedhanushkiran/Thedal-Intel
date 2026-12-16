import os
from pathlib import Path
from tempfile import gettempdir
from uuid import uuid4


_test_database = Path(gettempdir()) / f"thedal-tests-{uuid4().hex}.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_test_database.as_posix()}"


def pytest_unconfigure(config):
    from app.db import engine

    engine.dispose()
    for suffix in ("", "-journal", "-wal", "-shm"):
        Path(f"{_test_database}{suffix}").unlink(missing_ok=True)
