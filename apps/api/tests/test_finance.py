import datetime
import os
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

# Activamos el modo desarrollo para poder usar X-Tenant-Id
os.environ["DEV_MODE"] = "true"

from app.main import app

client = TestClient(app)
HEADERS = {"X-Tenant-Id": "a1111111-1111-1111-1111-111111111111"}

# Mock data
MOCK_BANK_MOVEMENTS = [
    {
        "id": "bm-1",
        "tenant_id": "a1111111-1111-1111-1111-111111111111",
        "banco": "BCP",
        "fecha": "2026-06-01",
        "glosa": "Cobro cliente 1",
        "monto": 5000.0,
        "direccion": "ABONO",
        "area": "TESORERIA",
        "conciliado": True
    },
    {
        "id": "bm-2",
        "tenant_id": "a1111111-1111-1111-1111-111111111111",
        "banco": "BCP",
        "fecha": "2026-06-02",
        "glosa": "Pago proveedor 1",
        "monto": 2000.0,
        "direccion": "CARGO",
        "area": "COMPRAS",
        "conciliado": True
    }
]

MOCK_COMPROBANTES = [
    {
        "id": "comp-1",
        "tenant_id": "a1111111-1111-1111-1111-111111111111",
        "origen": "VENTA",
        "periodo": "202606",
        "tipo_cp": "01",
        "serie": "F001",
        "numero": "00001",
        "fecha_emision": "2026-06-03",
        "fecha_vcto": "2026-06-15",
        "total": 8000.0,
        "estado_tesorito": "PENDIENTE"
    },
    {
        "id": "comp-2",
        "tenant_id": "a1111111-1111-1111-1111-111111111111",
        "origen": "COMPRA",
        "periodo": "202606",
        "tipo_cp": "01",
        "serie": "F002",
        "numero": "00301",
        "fecha_emision": "2026-06-04",
        "fecha_vcto": "2026-06-20",
        "total": 12000.0,
        "estado_tesorito": "SUGERIDO"
    }
]


@pytest.fixture
def mock_db_helpers():
    """Mock database fetch functions so we test aggregation logic in isolation."""
    with patch("app.finance.router.fetch_bank_movements") as mock_bm, \
         patch("app.finance.router.fetch_comprobantes") as mock_comp, \
         patch("app.finance.router.fetch_partial_payments") as mock_parts:
        mock_bm.return_value = MOCK_BANK_MOVEMENTS
        mock_comp.return_value = MOCK_COMPROBANTES
        mock_parts.return_value = {}  # No partial payments by default
        yield mock_bm, mock_comp, mock_parts


def test_cashflow_endpoint_requires_auth():
    """Unauthenticated requests must return 401."""
    os.environ.pop("DEV_MODE", None)
    response = TestClient(app).get("/api/finance/cashflow")
    assert response.status_code == 401
    os.environ["DEV_MODE"] = "true"


def test_get_cashflow_aggregation(mock_db_helpers):
    """Verify that actuals are grouped by date/category, and projections by due date."""
    response = client.get("/api/finance/cashflow", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    
    # Debe retornar entradas y alertas
    assert "entries" in data
    assert "alerts" in data
    
    entries = data["entries"]
    
    # Verificar histórico (real) de banco
    # 2026-06-01: BCP Abono 5000 (TESORERIA -> VENTAS)
    bm_inflow = next(e for e in entries if e["date"] == "2026-06-01" and e["category"] == "VENTAS")
    assert bm_inflow["actual"] == 5000.0
    assert bm_inflow["projected"] == 0.0
    
    # 2026-06-02: BCP Cargo 2000 (COMPRAS -> PROVEEDORES)
    bm_outflow = next(e for e in entries if e["date"] == "2026-06-02" and e["category"] == "PROVEEDORES")
    assert bm_outflow["actual"] == 2000.0
    assert bm_outflow["projected"] == 0.0
    
    # Verificar proyecciones
    # 2026-06-15: comp-1 VENTA 8000 (VENTAS)
    proj_inflow = next(e for e in entries if e["date"] == "2026-06-15" and e["category"] == "VENTAS")
    assert proj_inflow["projected"] == 8000.0
    assert proj_inflow["actual"] == 0.0
    
    # 2026-06-20: comp-2 COMPRA 12000 (PROVEEDORES)
    proj_outflow = next(e for e in entries if e["date"] == "2026-06-20" and e["category"] == "PROVEEDORES")
    assert proj_outflow["projected"] == 12000.0
    assert proj_outflow["actual"] == 0.0


def test_get_cashflow_partial_payments(mock_db_helpers):
    """Verify that only the remaining unpaid balance is projected."""
    mock_bm, mock_comp, mock_parts = mock_db_helpers
    
    # comp-1 (total 8000) tiene un pago parcial conciliado de 3000
    mock_parts.return_value = {
        "comp-1": 3000.0
    }
    
    response = client.get("/api/finance/cashflow", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    entries = data["entries"]
    
    # La proyección de la venta el 2026-06-15 debe ser de 5000 (8000 - 3000)
    proj_inflow = next(e for e in entries if e["date"] == "2026-06-15" and e["category"] == "VENTAS")
    assert proj_inflow["projected"] == 5000.0


def test_get_cashflow_alerts(mock_db_helpers):
    """Verify that a cash alert is generated when cumulative balance drops below 0."""
    mock_bm, mock_comp, mock_parts = mock_db_helpers
    
    # Caja inicial real:
    # 2026-06-01: +5000
    # 2026-06-02: -2000
    # Caja inicial acumulada = 3000
    # Proyecciones:
    # 2026-06-15: +8000 -> acumulada = 11000
    # 2026-06-20: -12000 -> acumulada = -1000 (quiebre!)
    
    response = client.get("/api/finance/cashflow", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    
    assert "alerts" in data
    alerts = data["alerts"]
    
    # Debe haber una alerta el 2026-06-20 por un déficit de 1000
    assert len(alerts) == 1
    alert = alerts[0]
    assert alert["alert_type"] == "NEGATIVE_PROJECTED"
    assert alert["date"] == "2026-06-20"
    assert alert["deficit"] == 1000.0
    assert "quiebre" in alert["message"].lower() or "déficit" in alert["message"].lower() or "insuficiente" in alert["message"].lower() or "negativo" in alert["message"].lower()


def test_get_aging_buckets(mock_db_helpers):
    mock_bm, mock_comp, mock_parts = mock_db_helpers
    today = datetime.date.today()
    
    # We set custom comprobantes with relative dates
    mock_comp.return_value = [
        # Bucket 0-30: 0 to 30 days overdue (and future due)
        {
            "id": "c-age-1",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=10)).isoformat(),
            "total": 1000.0,
            "estado_tesorito": "PENDIENTE"
        },
        # Bucket 0-30: future due (retraso <= 0)
        {
            "id": "c-age-2",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today + datetime.timedelta(days=5)).isoformat(),
            "total": 1500.0,
            "estado_tesorito": "SUGERIDO"
        },
        # Bucket 31-60: 31 to 60 days overdue
        {
            "id": "c-age-3",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=45)).isoformat(),
            "total": 2000.0,
            "estado_tesorito": "PENDIENTE"
        },
        # Bucket 61-90: 61 to 90 days overdue
        {
            "id": "c-age-4",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=75)).isoformat(),
            "total": 3000.0,
            "estado_tesorito": "SUGERIDO"
        },
        # Bucket 90+: > 90 days overdue
        {
            "id": "c-age-5",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=120)).isoformat(),
            "total": 4000.0,
            "estado_tesorito": "PENDIENTE"
        },
        # Ignore purchase invoices
        {
            "id": "c-age-6",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "COMPRA",
            "fecha_vcto": (today - datetime.timedelta(days=10)).isoformat(),
            "total": 5000.0,
            "estado_tesorito": "PENDIENTE"
        },
        # Ignore CONCILIADO invoices
        {
            "id": "c-age-7",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=10)).isoformat(),
            "total": 6000.0,
            "estado_tesorito": "CONCILIADO"
        }
    ]
    
    response = client.get("/api/finance/aging", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    assert "buckets" in data
    buckets = data["buckets"]
    
    # 4 buckets exactly
    assert len(buckets) == 4
    
    b0_30 = next(b for b in buckets if b["range"] == "0-30")
    b31_60 = next(b for b in buckets if b["range"] == "31-60")
    b61_90 = next(b for b in buckets if b["range"] == "61-90")
    b90_plus = next(b for b in buckets if b["range"] == "90+")
    
    assert b0_30["total"] == 2500.0   # 1000 + 1500
    assert b0_30["count"] == 2
    
    assert b31_60["total"] == 2000.0
    assert b31_60["count"] == 1
    
    assert b61_90["total"] == 3000.0
    assert b61_90["count"] == 1
    
    assert b90_plus["total"] == 4000.0
    assert b90_plus["count"] == 1


def test_get_aging_partial_payments(mock_db_helpers):
    mock_bm, mock_comp, mock_parts = mock_db_helpers
    today = datetime.date.today()
    
    mock_comp.return_value = [
        {
            "id": "c-age-pp1",
            "tenant_id": "a1111111-1111-1111-1111-111111111111",
            "origen": "VENTA",
            "fecha_vcto": (today - datetime.timedelta(days=15)).isoformat(),
            "total": 5000.0,
            "estado_tesorito": "PENDIENTE"
        }
    ]
    
    # partial payment of 1500
    mock_parts.return_value = {
        "c-age-pp1": 1500.0
    }
    
    response = client.get("/api/finance/aging", headers=HEADERS)
    assert response.status_code == 200
    data = response.json()
    buckets = data["buckets"]
    
    b0_30 = next(b for b in buckets if b["range"] == "0-30")
    assert b0_30["total"] == 3500.0  # 5000 - 1500
    assert b0_30["count"] == 1

