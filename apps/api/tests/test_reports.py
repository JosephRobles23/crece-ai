import os
from unittest.mock import patch

from fastapi.testclient import TestClient

# Activate development mode for header-based auth
os.environ["DEV_MODE"] = "true"

from app.main import app

client = TestClient(app)
HEADERS = {"X-Tenant-Id": "a1111111-1111-1111-1111-111111111111"}


def test_export_report_requires_auth():
    """Unauthenticated requests must return 401."""
    os.environ.pop("DEV_MODE", None)
    response = TestClient(app).post("/api/reports/export", json={
        "report_type": "aging",
        "format": "xlsx",
        "filters": {}
    })
    assert response.status_code == 401
    os.environ["DEV_MODE"] = "true"


def test_export_report_aging_lifecycle():
    """Verify posting an export job for aging runs the background task and produces a valid downloadable file."""
    # Mock databases to return structured test records
    today_str = "2026-06-23"
    mock_comp = [
        {
            "id": "c-1",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": today_str,
            "total": 1000.0,
            "estado_tesorito": "PENDIENTE"
        }
      ]

    with patch("app.finance.router.fetch_bank_movements") as mock_bm_fn, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp_fn, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts_fn:
        mock_bm_fn.return_value = []
        mock_comp_fn.return_value = mock_comp
        mock_parts_fn.return_value = {}

        # 1. Trigger export
        resp = client.post("/api/reports/export", json={
            "report_type": "aging",
            "format": "xlsx",
            "filters": {}
        }, headers=HEADERS)
        
        assert resp.status_code == 200
        data = resp.json()
        assert "job_id" in data
        assert data["status"] in ("PENDING", "COMPLETED")
        
        job_id = data["job_id"]
        
        # 2. Get status (FastAPI runs background tasks during the client request call, so it should be COMPLETED immediately)
        status_resp = client.get(f"/api/reports/{job_id}", headers=HEADERS)
        assert status_resp.status_code == 200
        status_data = status_resp.json()
        assert status_data["job_id"] == job_id
        assert status_data["status"] == "COMPLETED"
        assert status_data["download_url"] is not None
        
        download_url = status_data["download_url"]
        
        # 3. Download and verify binary Excel headers
        dl_resp = client.get(download_url, headers=HEADERS)
        assert dl_resp.status_code == 200
        assert dl_resp.headers["content-type"] == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        assert "attachment" in dl_resp.headers["content-disposition"]


def test_export_report_cashflow_lifecycle():
    """Verify exporting cashflow details executes successfully and builds sheet columns."""
    with patch("app.finance.router.fetch_bank_movements") as mock_bm_fn, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp_fn, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts_fn:
        mock_bm_fn.return_value = []
        mock_comp_fn.return_value = []
        mock_parts_fn.return_value = {}

        resp = client.post("/api/reports/export", json={
            "report_type": "cashflow",
            "format": "xlsx",
            "filters": {}
        }, headers=HEADERS)
        
        assert resp.status_code == 200
        job_id = resp.json()["job_id"]
        
        status_resp = client.get(f"/api/reports/{job_id}", headers=HEADERS)
        assert status_resp.status_code == 200
        assert status_resp.json()["status"] == "COMPLETED"
        
        download_url = status_resp.json()["download_url"]
        dl_resp = client.get(download_url, headers=HEADERS)
        assert dl_resp.status_code == 200
