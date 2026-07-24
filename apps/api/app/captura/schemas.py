from __future__ import annotations

from pydantic import BaseModel


class OcrResult(BaseModel):
    ruc_emisor: str | None = None
    razon_social_emisor: str | None = None
    tipo_comprobante: str | None = None
    serie: str | None = None
    numero: str | None = None
    fecha_emision: str | None = None
    fecha_vcto: str | None = None
    moneda: str = "PEN"
    subtotal: float | None = None
    igv: float | None = None
    total: float | None = None
    descripcion_items: str | None = None
    cuenta_sugerida: str | None = None
    cuenta_nombre: str | None = None
    razon_clasificacion: str | None = None
    confianza_ocr: float | None = None


class CaptureDocumentOut(BaseModel):
    id: str
    tenant_id: str
    storage_path: str
    filename: str
    mime_type: str
    file_size_bytes: int | None = None
    status: str
    ocr_result: OcrResult | None = None
    cuenta_sugerida: str | None = None
    cuenta_aprobada: str | None = None
    razon_clasificacion: str | None = None
    confianza_ocr: float | None = None
    comprobante_id: str | None = None
    error_message: str | None = None
    thumbnail_url: str | None = None
    created_at: str
    updated_at: str


class UploadResponse(BaseModel):
    id: str
    status: str


class ApproveRequest(BaseModel):
    cuenta_aprobada: str | None = None


class ApproveResponse(BaseModel):
    id: str
    status: str
    comprobante_id: str | None = None
    match_type: str  # "sire_match" | "created" | "ambiguous_created"
