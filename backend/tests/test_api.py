from fastapi.testclient import TestClient

from app.db import Base, SessionLocal, engine
from app.main import app
from app.schemas import UserCreate
from app.services.auth import create_user


def setup_module():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        create_user(
            db,
            UserCreate(
                full_name="Test Administrator",
                email="api-admin@example.test",
                password="test-admin-password-123",
                role="admin",
            ),
        )


def teardown_module():
    Base.metadata.drop_all(bind=engine)


def test_upload_and_indicator_api():
    csv_bytes = (
        b"Complaint ID,Crime Additional Information,Suspect Details\n"
        b"NCRP-001,Victim paid scam@oksbi and visited https://fake.example/shop,9876543210\n"
    )

    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "api-admin@example.test", "password": "test-admin-password-123"},
        )
        assert login.status_code == 200

        upload = client.post(
            "/api/v1/complaints/upload",
            files={"file": ("complaints.csv", csv_bytes, "text/csv")},
        )
        assert upload.status_code == 200
        body = upload.json()
        assert body["imported_rows"] == 1
        assert body["extracted_indicators"] >= 4

        complaint_id = body["complaints"][0]["id"]
        detail = client.get(f"/api/v1/complaints/{complaint_id}")
        assert detail.status_code == 200

        indicators = client.get("/api/v1/indicators", params={"complaint_id": complaint_id})
        assert indicators.status_code == 200
        kinds = {item["kind"] for item in indicators.json()}
        assert {"upi", "url", "domain", "phone"}.issubset(kinds)
