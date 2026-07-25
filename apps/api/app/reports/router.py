import os
import tempfile
import time
import uuid

import openpyxl
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import FileResponse
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from pydantic import BaseModel

from app.core.config import settings
from app.core.deps import TenantContext, get_current_tenant
from app.finance.router import get_aging, get_cashflow, get_db_client

router = APIRouter(prefix="/api/reports", tags=["reports"])

# In-memory fallback for DEV_MODE or missing db
MOCK_EXPORT_JOBS: dict[str, dict] = {}


class ExportRequest(BaseModel):
    report_type: str
    format: str
    filters: dict


class ExportResponse(BaseModel):
    job_id: str
    status: str


class ReportStatusResponse(BaseModel):
    job_id: str
    status: str
    download_url: str | None


def cleanup_temp_reports():
    """Clean up old temporary export files to prevent clutter (older than 10 minutes)."""
    try:
        temp_dir = tempfile.gettempdir()
        now = time.time()
        for f in os.listdir(temp_dir):
            if f.startswith("crece_report_") and f.endswith(".xlsx"):
                path = os.path.join(temp_dir, f)
                if now - os.path.getmtime(path) > 600:
                    try:
                        os.remove(path)
                    except Exception:
                        pass
    except Exception:
        pass


def update_job_status(job_id: str, status: str, file_path: str | None):
    client = get_db_client()
    if client:
        try:
            res = client.table("export_jobs").update({"status": status, "file_path": file_path}).eq("id", job_id).execute()
            if res.data:
                return
        except Exception:
            pass
    if job_id in MOCK_EXPORT_JOBS:
        MOCK_EXPORT_JOBS[job_id]["status"] = status
        MOCK_EXPORT_JOBS[job_id]["file_path"] = file_path



async def generate_excel_report_task(job_id: str, tenant: TenantContext, report_type: str):
    """Async background task to compile and save report to Excel using openpyxl."""
    try:
        cleanup_temp_reports()


        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = f"Reporte {report_type.capitalize()}"

        # Design system olive style
        font_header = Font(name="Arial", size=11, bold=True, color="FFFFFF")
        fill_header = PatternFill(start_color="3F4633", end_color="3F4633", fill_type="solid")
        align_center = Alignment(horizontal="center", vertical="center")
        align_right = Alignment(horizontal="right", vertical="center")
        align_left = Alignment(horizontal="left", vertical="center")

        if report_type == "aging":
            resp = await get_aging(tenant)
            buckets = resp.buckets

            # Write headers
            headers = ["Tramo de Vencimiento (Días)", "Total Pendiente", "Cantidad de Facturas"]
            for col_idx, h in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col_idx, value=h)
                cell.font = font_header
                cell.fill = fill_header
                cell.alignment = align_center

            # Write rows
            for row_idx, b in enumerate(buckets, 2):
                ws.cell(row=row_idx, column=1, value=b.range).alignment = align_left
                
                cell_total = ws.cell(row=row_idx, column=2, value=b.total)
                cell_total.number_format = 'S/ #,##0.00'
                cell_total.alignment = align_right
                
                cell_count = ws.cell(row=row_idx, column=3, value=b.count)
                cell_count.number_format = '#,##0'
                cell_count.alignment = align_right

        elif report_type == "cashflow":
            resp = await get_cashflow(tenant)
            entries = resp.entries

            # Write headers
            headers = ["Fecha", "Categoría", "Tipo", "Ingreso", "Egreso"]
            for col_idx, h in enumerate(headers, 1):
                cell = ws.cell(row=1, column=col_idx, value=h)
                cell.font = font_header
                cell.fill = fill_header
                cell.alignment = align_center

            # Write rows
            for row_idx, e in enumerate(entries, 2):
                ws.cell(row=row_idx, column=1, value=e.date).alignment = align_center
                ws.cell(row=row_idx, column=2, value=e.category).alignment = align_left
                
                is_projected = e.actual == 0
                type_str = "Proyectado" if is_projected else "Real"
                ws.cell(row=row_idx, column=3, value=type_str).alignment = align_center
                
                is_venta = e.category == "VENTAS"
                total_val = e.actual + e.projected
                
                cell_inflow = ws.cell(row=row_idx, column=4, value=total_val if is_venta else None)
                cell_inflow.number_format = 'S/ #,##0.00'
                cell_inflow.alignment = align_right
                
                cell_outflow = ws.cell(row=row_idx, column=5, value=total_val if not is_venta else None)
                cell_outflow.number_format = 'S/ #,##0.00'
                cell_outflow.alignment = align_right

        # Auto-fit columns width
        for col in ws.columns:
            max_len = 0
            for cell in col:
                val = str(cell.value or '')
                if cell.number_format and 'S/' in cell.number_format and isinstance(cell.value, (int, float)):
                    val = f"S/ {cell.value:,.2f}"
                max_len = max(max_len, len(val))
            col_letter = get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 4, 12)

        # Storage logic
        client = get_db_client()
        dev_mode = settings.dev_mode
        
        if client and not dev_mode:
            # Upload to Supabase Storage in PROD
            fd, temp_path = tempfile.mkstemp(suffix=".xlsx")
            os.close(fd)
            wb.save(temp_path)
            
            bucket_path = f"{tenant.tenant_id}/{job_id}.xlsx"
            with open(temp_path, "rb") as f:
                client.storage.from_("reports").upload(
                    file=f,
                    path=bucket_path,
                    file_options={"content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
                )
            os.remove(temp_path)
            file_path = f"storage://reports/{bucket_path}"
        else:
            # Save locally in temp folder for DEV_MODE
            temp_dir = tempfile.gettempdir()
            file_name = f"crece_report_{job_id}.xlsx"
            file_path = os.path.join(temp_dir, file_name)
            wb.save(file_path)

        update_job_status(job_id, "COMPLETED", file_path)

    except Exception:
        import traceback
        traceback.print_exc()
        update_job_status(job_id, "FAILED", None)


@router.post("/export", response_model=ExportResponse)
async def export_report(
    req: ExportRequest,
    background_tasks: BackgroundTasks,
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Enqueue export report job."""
    job_id = str(uuid.uuid4())
    
    job_data = {
        "id": job_id,
        "tenant_id": tenant.tenant_id,
        "report_type": req.report_type,
        "format": req.format,
        "status": "PENDING",
        "file_path": None,
        "filter": req.filters
    }

    client = get_db_client()
    db_success = False
    print(f"--- export_report: client exists={client is not None} ---")
    if client:
        try:
            client.table("export_jobs").insert({
                "id": job_id,
                "tenant_id": tenant.tenant_id,
                "report_type": req.report_type,
                "format": req.format,
                "status": "PENDING",
                "filter": req.filters
            }).execute()
            db_success = True
            print("--- export_report: DB insert succeeded ---")
        except Exception as e:
            print(f"--- export_report: DB insert failed: {e} ---")
            pass

    if not db_success:
        print("--- export_report: Fallback - storing in MOCK_EXPORT_JOBS ---")
        MOCK_EXPORT_JOBS[job_id] = job_data

    # Dispatch to background task
    background_tasks.add_task(generate_excel_report_task, job_id, tenant, req.report_type)

    return ExportResponse(job_id=job_id, status="PENDING")



@router.get("/{job_id}", response_model=ReportStatusResponse)
async def get_report_status(
    job_id: str,
    tenant: TenantContext = Depends(get_current_tenant),
):
    """Retrieve status and download url of export job."""
    client = get_db_client()
    job = None
    print(f"--- get_report_status: job_id={job_id}, client exists={client is not None} ---")
    if client:
        try:
            res = client.table("export_jobs").select("*").eq("id", job_id).execute()
            if res.data:
                job = res.data[0]
                print(f"--- get_report_status: Found job in DB: status={job.get('status')} ---")
            else:
                print("--- get_report_status: Job NOT found in DB ---")
        except Exception as e:
            print(f"--- get_report_status: DB select failed: {e} ---")
            pass

    if not job and job_id in MOCK_EXPORT_JOBS:
        job = MOCK_EXPORT_JOBS[job_id]
        print(f"--- get_report_status: Found job in MOCK_EXPORT_JOBS: status={job.get('status')} ---")

    if not job:
        print("--- get_report_status: Job NOT found anywhere ---")
        raise HTTPException(404, "Trabajo de exportación no encontrado.")

    status = job["status"]

    file_path = job.get("file_path")
    download_url = None

    if status == "COMPLETED" and file_path:
        if file_path.startswith("storage://"):
            # Generate Supabase Signed URL
            if client:
                try:
                    parts = file_path.replace("storage://", "").split("/", 1)
                    bucket = parts[0]
                    path = parts[1]
                    signed_res = client.storage.from_(bucket).create_signed_url(path, 86400)
                    download_url = signed_res.get("signedURL")
                except Exception:
                    pass
            # Fallback to local download if Signed URL fails
            if not download_url:
                download_url = f"/api/reports/download/{job_id}"
        else:
            download_url = f"/api/reports/download/{job_id}"

    return ReportStatusResponse(job_id=job_id, status=status, download_url=download_url)


@router.get("/download/{job_id}")
async def download_report(
    job_id: str,
):
    """Serve local temporary report file in DEV_MODE."""
    client = get_db_client()
    file_path = None
    if client:
        try:
            res = client.table("export_jobs").select("file_path").eq("id", job_id).execute()
            if res.data:
                file_path = res.data[0]["file_path"]
        except Exception:
            pass
            
    if not file_path and job_id in MOCK_EXPORT_JOBS:
        file_path = MOCK_EXPORT_JOBS[job_id]["file_path"]
        
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(404, "Archivo de reporte no encontrado o ya expiró.")
        
    return FileResponse(
        file_path,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=f"reporte_{job_id}.xlsx"
    )

