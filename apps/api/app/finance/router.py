import datetime
import os

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from supabase import Client, create_client

from app.core.config import settings
from app.core.deps import TenantContext, get_current_tenant

router = APIRouter(prefix="/api/finance", tags=["finance"])


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class CashflowEntry(BaseModel):
    date: str
    projected: float
    actual: float
    category: str


class CashflowAlert(BaseModel):
    alert_type: str                  # "NEGATIVE_PROJECTED"
    severity: str                    # "WARNING"
    message: str
    date: str
    deficit: float


class CashflowResponse(BaseModel):
    entries: list[CashflowEntry]
    alerts: list[CashflowAlert]


class AgingBucket(BaseModel):
    range: str  # "0-30", "31-60", "61-90", "90+"
    total: float
    count: int


class AgingResponse(BaseModel):
    buckets: list[AgingBucket]


# ---------------------------------------------------------------------------
# Database Helpers
# ---------------------------------------------------------------------------

def get_db_client() -> Client | None:
    """Initialize Supabase client if credentials are set."""
    if settings.supabase_url and settings.supabase_service_role_key:
        try:
            return create_client(settings.supabase_url, settings.supabase_service_role_key)
        except Exception:
            pass
    return None


def fetch_bank_movements(tenant_id: str) -> list[dict]:
    """Retrieve bank movements for the tenant. Fallback to mock data in DEV_MODE."""
    client = get_db_client()
    if client:
        try:
            res = client.table("bank_movements").select("*").eq("tenant_id", tenant_id).execute()
            return res.data or []
        except Exception:
            pass

    # Fallback mock data for local DEV_MODE testing (dynamic relative dates)
    if settings.dev_mode:
        today = datetime.date.today()
        return [
            # Inflows (Abonos)
            {
                "id": "bm-mock-1",
                "tenant_id": tenant_id,
                "banco": "BCP",
                "fecha": (today - datetime.timedelta(days=5)).isoformat(),
                "glosa": "COBRO FACTURA F001-00001 / ABC CONSTRUCCIONES",
                "monto": 5000.0,
                "direccion": "ABONO",
                "area": "TESORERIA",
                "conciliado": True
            },
            {
                "id": "bm-mock-2",
                "tenant_id": tenant_id,
                "banco": "BCP",
                "fecha": (today - datetime.timedelta(days=4)).isoformat(),
                "glosa": "COBRO FACTURA F001-00002 / FERRETERIA CENTRAL",
                "monto": 8500.0,
                "direccion": "ABONO",
                "area": "TESORERIA",
                "conciliado": True
            },
            {
                "id": "bm-mock-3",
                "tenant_id": tenant_id,
                "banco": "Interbank",
                "fecha": (today - datetime.timedelta(days=2)).isoformat(),
                "glosa": "ABONO CAPITAL SOCIOS",
                "monto": 15000.0,
                "direccion": "ABONO",
                "area": "TESORERIA",
                "conciliado": False
            },
            # Outflows (Cargos)
            {
                "id": "bm-mock-4",
                "tenant_id": tenant_id,
                "banco": "BCP",
                "fecha": (today - datetime.timedelta(days=5)).isoformat(),
                "glosa": "PAGO PROVEEDOR ACEROS DEL PERU",
                "monto": 8000.0,
                "direccion": "CARGO",
                "area": "COMPRAS",
                "conciliado": True
            },
            {
                "id": "bm-mock-5",
                "tenant_id": tenant_id,
                "banco": "BCP",
                "fecha": (today - datetime.timedelta(days=1)).isoformat(),
                "glosa": "PAGO PLANILLA QUINCENA",
                "monto": 12000.0,
                "direccion": "CARGO",
                "area": "PLANILLA",
                "conciliado": False
            }
        ]
    return []


def fetch_comprobantes(tenant_id: str) -> list[dict]:
    """Retrieve comprobantes for the tenant. Fallback to mock data in DEV_MODE."""
    client = get_db_client()
    if client:
        try:
            res = client.table("comprobantes").select("*").eq("tenant_id", tenant_id).execute()
            return res.data or []
        except Exception:
            pass

    # Fallback mock data for local DEV_MODE testing (dynamic relative dates)
    if settings.dev_mode:
        today = datetime.date.today()
        return [
            # Ventas (Inflows)
            {
                "id": "comp-mock-1",
                "tenant_id": tenant_id,
                "origen": "VENTA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F001",
                "numero": "00003",
                "fecha_emision": (today - datetime.timedelta(days=5)).isoformat(),
                "fecha_vcto": (today + datetime.timedelta(days=5)).isoformat(),
                "total": 5000.0,
                "estado_tesorito": "PENDIENTE"
            },
            {
                "id": "comp-mock-2",
                "tenant_id": tenant_id,
                "origen": "VENTA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F001",
                "numero": "00004",
                "fecha_emision": (today - datetime.timedelta(days=4)).isoformat(),
                "fecha_vcto": (today + datetime.timedelta(days=10)).isoformat(),
                "total": 7500.0,
                "estado_tesorito": "SUGERIDO"
            },
            # Ventas Overdue for diverse aging buckets in Demo
            {
                "id": "comp-mock-5",
                "tenant_id": tenant_id,
                "origen": "VENTA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F001",
                "numero": "00005",
                "fecha_emision": (today - datetime.timedelta(days=50)).isoformat(),
                "fecha_vcto": (today - datetime.timedelta(days=40)).isoformat(),
                "total": 12500.0,
                "estado_tesorito": "PENDIENTE"
            },
            {
                "id": "comp-mock-6",
                "tenant_id": tenant_id,
                "origen": "VENTA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F001",
                "numero": "00006",
                "fecha_emision": (today - datetime.timedelta(days=80)).isoformat(),
                "fecha_vcto": (today - datetime.timedelta(days=70)).isoformat(),
                "total": 8900.0,
                "estado_tesorito": "PENDIENTE"
            },
            {
                "id": "comp-mock-7",
                "tenant_id": tenant_id,
                "origen": "VENTA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F001",
                "numero": "00007",
                "fecha_emision": (today - datetime.timedelta(days=120)).isoformat(),
                "fecha_vcto": (today - datetime.timedelta(days=110)).isoformat(),
                "total": 15000.0,
                "estado_tesorito": "PENDIENTE"
            },
            # Compras (Outflows)
            {
                "id": "comp-mock-3",
                "tenant_id": tenant_id,
                "origen": "COMPRA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F002",
                "numero": "00120",
                "fecha_emision": (today - datetime.timedelta(days=2)).isoformat(),
                "fecha_vcto": (today + datetime.timedelta(days=12)).isoformat(),
                "total": 6000.0,
                "estado_tesorito": "PENDIENTE"
            },
            {
                "id": "comp-mock-4",
                "tenant_id": tenant_id,
                "origen": "COMPRA",
                "periodo": today.strftime("%Y%m"),
                "tipo_cp": "01",
                "serie": "F002",
                "numero": "00121",
                "fecha_emision": today.isoformat(),
                "fecha_vcto": (today + datetime.timedelta(days=20)).isoformat(),
                "total": 22000.0,  # Hará que la caja caiga por debajo de cero!
                "estado_tesorito": "PENDIENTE"
            }
        ]
    return []


def fetch_partial_payments(tenant_id: str) -> dict[str, float]:
    """Calculate the total reconciled paid amounts for each comprobante."""
    client = get_db_client()
    if client:
        try:
            res = client.table("reconciliations").select("id, comprobante_id").eq("tenant_id", tenant_id).eq("estado", "CONCILIADO").execute()
            reconciliations = res.data or []
            if not reconciliations:
                return {}
            
            recon_ids = [r["id"] for r in reconciliations]
            res_lines = client.table("reconciliation_lines").select("reconciliation_id, bank_movement_id").in_("reconciliation_id", recon_ids).execute()
            lines = res_lines.data or []
            if not lines:
                return {}
            
            bm_ids = [l["bank_movement_id"] for l in lines]
            res_bm = client.table("bank_movements").select("id, monto").in_("id", bm_ids).execute()
            bm_map = {bm["id"]: float(bm["monto"]) for bm in res_bm.data or []}
            
            recon_amounts = {}
            for line in lines:
                r_id = line["reconciliation_id"]
                bm_id = line["bank_movement_id"]
                monto = bm_map.get(bm_id, 0.0)
                recon_amounts[r_id] = recon_amounts.get(r_id, 0.0) + monto
            
            payments = {}
            for r in reconciliations:
                c_id = r["comprobante_id"]
                if c_id:
                    payments[c_id] = payments.get(c_id, 0.0) + recon_amounts.get(r["id"], 0.0)
            return payments
        except Exception:
            pass
    return {}


# ---------------------------------------------------------------------------
# Shared alert computation — used by both REST endpoint and CashflowAlertTool
# ---------------------------------------------------------------------------

def compute_cashflow_alerts(
    bank_movements: list[dict],
    comprobantes: list[dict],
    partial_payments: dict[str, float],
) -> list[CashflowAlert]:
    events = []
    for bm in bank_movements:
        dt = datetime.date.fromisoformat(bm["fecha"])
        monto = float(bm["monto"])
        sign = 1.0 if bm["direccion"] == "ABONO" else -1.0
        events.append((dt, sign * monto))

    for cp in comprobantes:
        if cp["estado_tesorito"] not in ("PENDIENTE", "SUGERIDO"):
            continue
        dt_str = cp["fecha_vcto"] or cp["fecha_emision"]
        if not dt_str:
            continue
        dt = datetime.date.fromisoformat(dt_str)
        total = float(cp["total"])
        paid = partial_payments.get(cp["id"], 0.0)
        net_monto = max(0.0, total - paid)
        sign = 1.0 if cp["origen"] == "VENTA" else -1.0
        events.append((dt, sign * net_monto))

    events.sort(key=lambda x: x[0])

    balance = 0.0
    daily_balances: dict[datetime.date, float] = {}
    for dt, amount in events:
        balance += amount
        daily_balances[dt] = balance

    alerts = []
    for dt, bal in sorted(daily_balances.items()):
        if bal < 0.0:
            dt_str = dt.isoformat()
            alerts.append(
                CashflowAlert(
                    alert_type="NEGATIVE_PROJECTED",
                    severity="WARNING",
                    message=f"Alerta: Saldo de caja proyectado insuficiente el {dt_str}. Déficit estimado de S/ {abs(bal):.2f}.",
                    date=dt_str,
                    deficit=abs(bal),
                )
            )
    return alerts


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("/cashflow", response_model=CashflowResponse)
async def get_cashflow(
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Calculate dynamic projected vs. actual cash flow and dynamic alerts."""
    # 1. Fetch raw data from helper functions
    bank_movements = fetch_bank_movements(tenant.tenant_id)
    comprobantes = fetch_comprobantes(tenant.tenant_id)
    partial_payments = fetch_partial_payments(tenant.tenant_id)
    
    # 2. Daily aggregation maps
    # We group entries by (date_str, category)
    agg = {}
    
    # Process historical bank movements (Actuals)
    for bm in bank_movements:
        dt_str = bm["fecha"]
        monto = float(bm["monto"])
        direccion = bm["direccion"]
        area = bm.get("area", "TESORERIA")
        
        # Area contable mapping to category
        category = "OTROS"
        if area == "TESORERIA":
            category = "VENTAS"
        elif area == "COMPRAS":
            category = "PROVEEDORES"
        elif area == "PLANILLA":
            category = "PLANILLA"
        elif area == "IMPUESTOS":
            category = "IMPUESTOS"
            
        key = (dt_str, category)
        if key not in agg:
            agg[key] = {"actual": 0.0, "projected": 0.0}
            
        agg[key]["actual"] += monto
        
    # Process future pending comprobantes (Projected)
    for cp in comprobantes:
        if cp["estado_tesorito"] not in ("PENDIENTE", "SUGERIDO"):
            continue
            
        dt_str = cp["fecha_vcto"] or cp["fecha_emision"]
        if not dt_str:
            continue
            
        total = float(cp["total"])
        c_id = cp["id"]
        
        # Deduct partial payments
        paid = partial_payments.get(c_id, 0.0)
        net_monto = max(0.0, total - paid)
        
        origen = cp["origen"]
        category = "VENTAS" if origen == "VENTA" else "PROVEEDORES"
        
        key = (dt_str, category)
        if key not in agg:
            agg[key] = {"actual": 0.0, "projected": 0.0}
            
        agg[key]["projected"] += net_monto
        
    # Build list of CashflowEntry
    entries = []
    for (dt_str, category), val in sorted(agg.items()):
        entries.append(
            CashflowEntry(
                date=dt_str,
                projected=val["projected"],
                actual=val["actual"],
                category=category
            )
        )
        
    alerts = compute_cashflow_alerts(bank_movements, comprobantes, partial_payments)

    return CashflowResponse(entries=entries, alerts=alerts)


@router.get("/aging", response_model=AgingResponse)
async def get_aging(
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Calculate dynamic accounts receivable aging (morosidad) by client invoices."""
    comprobantes = fetch_comprobantes(tenant.tenant_id)
    partial_payments = fetch_partial_payments(tenant.tenant_id)
    
    today = datetime.date.today()
    
    # Initialize the four buckets
    buckets_map = {
        "0-30": {"total": 0.0, "count": 0},
        "31-60": {"total": 0.0, "count": 0},
        "61-90": {"total": 0.0, "count": 0},
        "90+": {"total": 0.0, "count": 0}
    }
    
    for cp in comprobantes:
        # Strictly sales invoices
        if cp["origen"] != "VENTA":
            continue
            
        # Strictly pending or suggested collections
        if cp["estado_tesorito"] not in ("PENDIENTE", "SUGERIDO"):
            continue
            
        dt_str = cp["fecha_vcto"] or cp["fecha_emision"]
        if not dt_str:
            continue
            
        due_date = datetime.date.fromisoformat(dt_str)
        days_overdue = (today - due_date).days
        
        total = float(cp["total"])
        paid = partial_payments.get(cp["id"], 0.0)
        net_monto = max(0.0, total - paid)
        
        # Only group if there's an outstanding balance
        if net_monto > 0.0:
            if days_overdue <= 30:
                bucket_key = "0-30"
            elif days_overdue <= 60:
                bucket_key = "31-60"
            elif days_overdue <= 90:
                bucket_key = "61-90"
            else:
                bucket_key = "90+"
                
            buckets_map[bucket_key]["total"] += net_monto
            buckets_map[bucket_key]["count"] += 1
            
    # Format Response
    buckets = [
        AgingBucket(
            range=r,
            total=buckets_map[r]["total"],
            count=buckets_map[r]["count"]
        )
        for r in ["0-30", "31-60", "61-90", "90+"]
    ]
    
    return AgingResponse(buckets=buckets)

