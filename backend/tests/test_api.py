from fastapi.testclient import TestClient

from app.api import intelligence as intelligence_api
from app.db import Base, SessionLocal, engine
from app.main import app
from app.schemas import UserCreate
from app.services.auth import create_user
from intelligence.risk.scorer import RiskAssessment, RiskFactor, RiskLevel
from intelligence.schemas.combined import CombinedIntelligenceResult
from intelligence.schemas.domain import DomainIntelligenceResult
from intelligence.schemas.website import WebsiteIntelligenceResult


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


def test_indicator_correlation_returns_other_complaints_only():
    csv_bytes = (
        b"NCRP Complaint,Crime Additional Information,Suspect Details\n"
        b"NCRP-CORR-001,Payment sent to shared@oksbi,1111111111\n"
        b"NCRP-CORR-002,Payment sent to shared@oksbi,2222222222\n"
        b"NCRP-CORR-003,Payment sent to shared@oksbi,3333333333\n"
        b"NCRP-CORR-004,Payment sent to solo@oksbi,4444444444\n"
    )

    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "api-admin@example.test", "password": "test-admin-password-123"},
        )
        assert login.status_code == 200
        upload = client.post(
            "/api/v1/complaints/upload",
            files={"file": ("correlation.csv", csv_bytes, "text/csv")},
        )
        assert upload.status_code == 200
        complaint_references = {
            item["id"]: item["reference_id"] for item in upload.json()["complaints"]
        }

        indicators = client.get("/api/v1/indicators", params={"kind": "upi"}).json()
        shared_indicator = next(item for item in indicators if item["normalized_value"] == "shared@oksbi")
        solo_indicator = next(item for item in indicators if item["normalized_value"] == "solo@oksbi")

        correlated = client.get(
            f"/api/v1/indicators/{shared_indicator['id']}/correlated"
        )
        assert correlated.status_code == 200
        expected_references = {
            "NCRP-CORR-001",
            "NCRP-CORR-002",
            "NCRP-CORR-003",
        } - {complaint_references[shared_indicator["complaint_id"]]}
        assert {item["reference_id"] for item in correlated.json()} == expected_references

        unique = client.get(f"/api/v1/indicators/{solo_indicator['id']}/correlated")
        assert unique.status_code == 200
        assert unique.json() == []


def test_complaint_export_contains_record_and_indicators():
    csv_bytes = (
        b"NCRP Complaint,Crime Additional Information,Suspect Details\n"
        b"NCRP-EXPORT-001,Reported phishing page https://export-target.example/login,Not supplied\n"
    )

    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "api-admin@example.test", "password": "test-admin-password-123"},
        )
        assert login.status_code == 200
        upload = client.post(
            "/api/v1/complaints/upload",
            files={"file": ("export.csv", csv_bytes, "text/csv")},
        )
        assert upload.status_code == 200
        complaint_id = upload.json()["complaints"][0]["id"]

        response = client.get(f"/api/v1/complaints/{complaint_id}/export")
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/plain")
        assert "NCRP-EXPORT-001" in response.text
        assert "export-target.example" in response.text
        assert "Source field: crime_additional_information" in response.text


def test_intelligence_api_returns_explainable_risk_breakdown(monkeypatch):
    domain = "risk-breakdown.example"
    assessment = RiskAssessment(
        domain=domain,
        risk_level=RiskLevel.LOW,
        score=6,
        factors=[
            RiskFactor(
                factor="domain_young",
                label="Domain registered under 30 days",
                weight=6,
                evidence="Domain was created recently.",
            )
        ],
        confidence="medium",
    )
    result = CombinedIntelligenceResult(
        domain_intelligence=DomainIntelligenceResult(domain=domain),
        website_intelligence=WebsiteIntelligenceResult(
            domain=domain,
            requested_url=f"https://{domain}",
            https=True,
        ),
        risk_assessment=assessment,
    )

    async def fake_enrich_domain(_domain: str):
        return result

    monkeypatch.setattr(intelligence_api, "enrich_domain", fake_enrich_domain)
    with TestClient(app) as client:
        login = client.post(
            "/api/v1/auth/login",
            json={"email": "api-admin@example.test", "password": "test-admin-password-123"},
        )
        assert login.status_code == 200
        response = client.get(f"/api/v1/intelligence/{domain}")

    assert response.status_code == 200
    risk = response.json()["risk_assessment"]
    assert risk["score"] == 6
    assert risk["factors"] == [
        {
            "factor": "domain_young",
            "label": "Domain registered under 30 days",
            "weight": 6,
            "evidence": "Domain was created recently.",
        }
    ]
    assert "not a legal finding" in risk["disclaimer"].lower()
