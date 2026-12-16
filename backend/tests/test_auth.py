from fastapi.testclient import TestClient
import base64

from app.db import Base, SessionLocal, engine
from app.main import app
from app.models import User
from app.schemas import UserCreate
from app.services.auth import create_user, verify_password

ADMIN_EMAIL = "auth-admin@example.test"
ADMIN_PASSWORD = "test-admin-password-123"


def setup_module():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        create_user(
            db,
            UserCreate(
                full_name="Auth Administrator",
                email=ADMIN_EMAIL,
                password=ADMIN_PASSWORD,
                role="admin",
            ),
        )


def teardown_module():
    Base.metadata.drop_all(bind=engine)


def test_complaint_api_requires_login_and_public_signup_is_disabled():
    with TestClient(app) as client:
        assert client.get("/api/v1/complaints").status_code == 401
        assert client.get("/api/v1/indicators").status_code == 401
        assert client.get("/api/v1/intelligence/example.test").status_code == 401
        assert client.post("/api/v1/auth/users", json={}).status_code == 401
        assert client.post("/api/v1/auth/signup", json={}).status_code == 404


def test_admin_login_creates_saved_user_and_analyst_cannot_create_accounts():
    with TestClient(app) as admin_client:
        login = admin_client.post(
            "/api/v1/auth/login",
            json={"email": ADMIN_EMAIL.upper(), "password": ADMIN_PASSWORD},
        )
        assert login.status_code == 200
        assert login.json()["role"] == "admin"
        assert "password_hash" not in login.json()
        assert admin_client.get("/api/v1/auth/me").json()["email"] == ADMIN_EMAIL

        payload = {
            "full_name": "Case Analyst",
            "email": "analyst@example.test",
            "password": "analyst-password-123",
            "role": "analyst",
        }
        created = admin_client.post("/api/v1/auth/users", json=payload)
        assert created.status_code == 201
        assert created.json()["email"] == payload["email"]
        assert "password" not in created.json()

        duplicate = admin_client.post(
            "/api/v1/auth/users",
            json={**payload, "email": payload["email"].upper()},
        )
        assert duplicate.status_code == 409
        assert {account["email"] for account in admin_client.get("/api/v1/auth/users").json()} == {
            ADMIN_EMAIL,
            payload["email"],
        }

    with SessionLocal() as db:
        analyst = db.query(User).filter_by(email="analyst@example.test").one()
        assert analyst.password_hash != payload["password"]
        assert verify_password(payload["password"], analyst.password_salt, analyst.password_hash)

    with TestClient(app) as analyst_client:
        analyst_login = analyst_client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        assert analyst_login.status_code == 200
        assert analyst_client.get("/api/v1/complaints").status_code == 200
        assert analyst_client.post("/api/v1/auth/users", json=payload).status_code == 403
        assert analyst_client.post("/api/v1/auth/logout").status_code == 204
        assert analyst_client.get("/api/v1/complaints").status_code == 401


def test_password_policy_and_login_failure():
    with TestClient(app) as client:
        assert client.post(
            "/api/v1/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        ).status_code == 200

        short_password = client.post(
            "/api/v1/auth/users",
            json={
                "full_name": "Short Password",
                "email": "short@example.test",
                "password": "short",
            },
        )
        assert short_password.status_code == 422

        missing_password = client.post(
            "/api/v1/auth/login",
            json={"email": ADMIN_EMAIL, "password": "incorrect-password"},
        )
        assert missing_password.status_code == 401


def test_cybersecurity_intern_can_use_dashboard_but_cannot_manage_accounts():
    payload = {
        "full_name": "Dhanush",
        "email": "dhanush@example.test",
        "password": "intern-password-123",
        "role": "intern",
    }

    with TestClient(app) as admin_client:
        admin_login = admin_client.post(
            "/api/v1/auth/login",
            json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        )
        assert admin_login.status_code == 200
        created = admin_client.post("/api/v1/auth/users", json=payload)
        assert created.status_code == 201
        assert created.json()["role"] == "intern"

    with TestClient(app) as intern_client:
        login = intern_client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        assert login.status_code == 200
        assert login.json()["role"] == "intern"
        assert intern_client.get("/api/v1/complaints").status_code == 200
        assert intern_client.get("/api/v1/auth/users").status_code == 403
        assert intern_client.post("/api/v1/auth/users", json=payload).status_code == 403


def test_password_verification_rejects_malformed_hash_material():
    short_salt = base64.b64encode(b"short").decode("ascii")
    valid_length_hash = base64.b64encode(b"x" * 64).decode("ascii")
    assert not verify_password("any-password", short_salt, valid_length_hash)
