import getpass

import pytest

from app.cli import create_first_admin
from app.db import Base, SessionLocal, engine
from app.models import User


def test_first_admin_bootstrap_is_interactive_and_one_time(monkeypatch, capsys):
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    responses = iter(["Initial Administrator", "first-admin@example.test"])
    passwords = iter(["bootstrap-password-123", "bootstrap-password-123"])
    monkeypatch.setattr("builtins.input", lambda _prompt: next(responses))
    monkeypatch.setattr(getpass, "getpass", lambda _prompt: next(passwords))

    create_first_admin()

    with SessionLocal() as db:
        user = db.query(User).filter_by(email="first-admin@example.test").one()
        assert user.role == "admin"
    assert "Administrator account created" in capsys.readouterr().out

    with pytest.raises(RuntimeError, match="user database is empty"):
        create_first_admin()
