"""SIRE API client: fetch propuestas RVIE (ventas) y RCE (compras).

Endpoint strategy depends on period status:
  - "No Presentado" (03): export propuesta → ticket → poll → download ZIP → parse
  - "Presentado" (01/02): resumen registro (direct binary download) → parse

When SUNAT_MOCK=true returns fixture data.
"""

from __future__ import annotations

import asyncio
import csv
import io
import json
import logging
import zipfile
from pathlib import Path

import httpx

from app.core.config import settings
from app.ingest.sunat_auth import SunatAuthClient, SunatAuthError

logger = logging.getLogger(__name__)

_BASE   = "https://api-sire.sunat.gob.pe/v1/contribuyente/migeigv/libros"
_FIXTURES_PATH = Path(__file__).parent / "fixtures" / "sire_sample.json"

COD_LIBRO_RCE  = "080000"
COD_LIBRO_RVIE = "140000"
COD_ORIGEN     = "2"

_TICKET_POLL_INTERVAL = 4   # seconds between polls
_TICKET_MAX_POLLS     = 7   # 28 seconds max


class SireClientError(Exception):
    pass


class SireClient:

    def __init__(self, auth: SunatAuthClient, ruc: str) -> None:
        self._auth = auth
        self._ruc = ruc

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def fetch_rvie(self, periodo: str) -> list[dict]:
        if settings.sunat_mock:
            return self._load_fixture()["rvie"]
        return await self._fetch(periodo, COD_LIBRO_RVIE, "rvie")

    async def fetch_rce(self, periodo: str) -> list[dict]:
        if settings.sunat_mock:
            return self._load_fixture()["rce"]
        return await self._fetch(periodo, COD_LIBRO_RCE, "rce")

    # ------------------------------------------------------------------
    # Mapping
    # ------------------------------------------------------------------

    def map_rvie_to_comprobante(self, item: dict, tenant_id: str, periodo: str) -> dict:
        return {
            "tenant_id": tenant_id,
            "origen": "VENTA",
            "periodo": periodo,
            "tipo_cp": item.get("codTipCpe"),
            "serie": item.get("numSerieCpe"),
            "numero": item.get("numCpe"),
            "fecha_emision": item.get("fecEmiCpe"),
            "fecha_vcto": item.get("fecVctoPago"),
            "ruc_contraparte": item.get("numRucCli"),
            "razon_social_contraparte": item.get("nomRzSocCli"),
            "base_imponible": item.get("mtoValFacExpo"),
            "igv": item.get("mtoIGV"),
            "total": item.get("mtoImporteTotal"),
            "moneda": item.get("codMoneda", "PEN"),
            "tipo_cambio": item.get("tipCambio", 1.000),
            "detraccion_pct": item.get("porDetraccion"),
            "estado_sunat": item.get("estadoCp"),
            "estado_tesorito": "NO_VALIDADO",
        }

    def map_rce_to_comprobante(self, item: dict, tenant_id: str, periodo: str) -> dict:
        return {
            "tenant_id": tenant_id,
            "origen": "COMPRA",
            "periodo": periodo,
            "tipo_cp": item.get("codTipCpe"),
            "serie": item.get("numSerieCpe"),
            "numero": item.get("numCpe"),
            "fecha_emision": item.get("fecEmiCpe"),
            "fecha_vcto": item.get("fecVctoPago"),
            "ruc_contraparte": item.get("numRucProv"),
            "razon_social_contraparte": item.get("nomRzSocProv"),
            "base_imponible": item.get("mtoValFacExpo"),
            "igv": item.get("mtoIGV"),
            "total": item.get("mtoImporteTotal"),
            "moneda": item.get("codMoneda", "PEN"),
            "tipo_cambio": item.get("tipCambio", 1.000),
            "detraccion_pct": item.get("porDetraccion"),
            "estado_sunat": item.get("estadoCp"),
            "estado_tesorito": "NO_VALIDADO",
        }

    # ------------------------------------------------------------------
    # Internal: main fetch dispatcher
    # ------------------------------------------------------------------

    async def _fetch(self, periodo: str, cod_libro: str, libro_path: str) -> list[dict]:
        token = await self._auth.get_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

        estado = await self._get_period_status(periodo, cod_libro, headers)
        logger.info("SIRE period %s codLibro=%s estado=%s", periodo, cod_libro, estado)

        if estado is None:
            logger.info("SIRE: period %s not in omisos for codLibro=%s — skip", periodo, cod_libro)
            return []

        if estado in ("01", "02"):
            logger.info("SIRE: period %s Presentado → resumen download", periodo)
            return await self._download_resumen(periodo, cod_libro, "4", headers)

        logger.info("SIRE: period %s estado=%s → ticket flow", periodo, estado)
        return await self._fetch_via_ticket(periodo, cod_libro, libro_path, headers)

    # ------------------------------------------------------------------
    # Period status check
    # ------------------------------------------------------------------

    async def _get_period_status(
        self, periodo: str, cod_libro: str, headers: dict
    ) -> str | None:
        url = f"{_BASE}/rvierce/padron/web/omisos/{cod_libro}/periodos"
        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.get(url, headers=headers)
            except httpx.RequestError as exc:
                raise SireClientError(f"Network error checking periods: {exc}") from exc

        if resp.status_code == 401:
            raise SunatAuthError("SIRE returned 401 — token expired")
        if resp.status_code != 200:
            logger.warning(
                "SIRE periods check %s for codLibro=%s — treating as no period (body: %s)",
                resp.status_code, cod_libro, resp.text[:100],
            )
            return None

        ejercicios = resp.json()
        for ejercicio in ejercicios:
            for p in ejercicio.get("lisPeriodos", []):
                if p.get("perTributario") == periodo:
                    return str(p.get("codEstado", ""))
        return None

    # ------------------------------------------------------------------
    # Route A: Presentado → resumen registro (direct binary download)
    # ------------------------------------------------------------------

    async def _download_resumen(
        self, periodo: str, cod_libro: str, cod_tipo_resumen: str, headers: dict
    ) -> list[dict]:
        url = (
            f"{_BASE}/rvierce/resumen/web/resumencomprobantes"
            f"/{periodo}/{cod_tipo_resumen}/1/exporta?codLibro={cod_libro}"
        )
        dl_headers = {**headers, "Accept": "*/*"}
        async with httpx.AsyncClient(timeout=30) as client:
            try:
                resp = await client.get(url, headers=dl_headers)
            except httpx.RequestError as exc:
                raise SireClientError(f"Network error downloading resumen: {exc}") from exc

        if resp.status_code == 401:
            raise SunatAuthError("SIRE returned 401 — token expired")
        if resp.status_code in (422, 500):
            logger.warning("SIRE resumen %s for %s/%s — no data", resp.status_code, periodo, cod_libro)
            return []
        if resp.status_code != 200:
            if cod_tipo_resumen == "4":
                logger.info("SIRE resumen tipo=4 failed (%s), trying tipo=1", resp.status_code)
                return await self._download_resumen(periodo, cod_libro, "1", headers)
            # tipo=1 also failed — no data available for this period
            logger.warning("SIRE resumen tipo=1 failed (%s) for %s/%s — no data", resp.status_code, periodo, cod_libro)
            return []

        return self._parse_binary_response(resp.content)

    # ------------------------------------------------------------------
    # Route B: No Presentado → propuesta export → ticket → poll → download
    # ------------------------------------------------------------------

    async def _fetch_via_ticket(
        self, periodo: str, cod_libro: str, libro_path: str, headers: dict
    ) -> list[dict]:
        export_url = (
            f"{_BASE}/{libro_path}/propuesta/web/propuesta/{periodo}"
            f"/exportacioncomprobantepropuesta"
            f"?codTipoArchivo=1&codOrigenEnvio={COD_ORIGEN}"
        )
        async with httpx.AsyncClient(timeout=20) as client:
            try:
                resp = await client.get(export_url, headers=headers)
            except httpx.RequestError as exc:
                raise SireClientError(f"Network error requesting export: {exc}") from exc

        if resp.status_code == 401:
            raise SunatAuthError("SIRE returned 401 — token expired")
        if resp.status_code != 200:
            # Any non-200 means no propuesta/data available for this period
            logger.warning(
                "SIRE export %s for %s/%s — no data, skipping (body: %s)",
                resp.status_code, libro_path, periodo, resp.text[:100],
            )
            return []

        try:
            data = resp.json()
        except Exception:
            raise SireClientError(f"SIRE export not JSON: {resp.text[:200]}")

        ticket = data.get("numTicket") or data.get("ticket")
        if not ticket:
            raise SireClientError(f"SIRE export: no numTicket in {data}")

        logger.info("SIRE export ticket: %s (periodo=%s)", ticket, periodo)
        report_meta = await self._poll_ticket(ticket, periodo, cod_libro, headers)
        if report_meta is None:
            return []  # estado=06: sin datos
        zip_bytes = await self._download_report(report_meta, headers)
        return self._parse_binary_response(zip_bytes)

    async def _poll_ticket(
        self, ticket: str, periodo: str, cod_libro: str, headers: dict
    ) -> dict:
        poll_url = (
            f"{_BASE}/rvierce/gestionprocesosmasivos/web/masivo/consultaestadotickets"
            f"?perIni={periodo}&perFin={periodo}&page=1&perPage=20"
            f"&numTicket={ticket}&codLibro={cod_libro}&codOrigenEnvio={COD_ORIGEN}"
        )
        for attempt in range(_TICKET_MAX_POLLS):
            await asyncio.sleep(_TICKET_POLL_INTERVAL)
            async with httpx.AsyncClient(timeout=15) as client:
                try:
                    resp = await client.get(poll_url, headers=headers)
                except httpx.RequestError as exc:
                    raise SireClientError(f"Network error polling ticket: {exc}") from exc

            if resp.status_code != 200:
                raise SireClientError(f"SIRE ticket poll {resp.status_code}: {resp.text[:200]}")

            registros = resp.json().get("registros") or resp.json().get("data") or []
            if not registros:
                continue

            reg = registros[0]
            estado = str(reg.get("codEstadoProceso", ""))
            logger.info("SIRE ticket %s estado=%s attempt=%d", ticket, estado, attempt + 1)

            if estado in ("3", "4"):
                archivo = reg.get("archivoReporte") or {}
                return {
                    "nomArchivoReporte": archivo.get("nomArchivoReporte", ""),
                    "codTipoArchivoReporte": archivo.get("codTipoArchivoReporte", ""),
                    "perTributario": reg.get("perTributario", periodo),
                    "codProceso": reg.get("codProceso", ""),
                    "numTicket": (reg.get("detalleTicket") or {}).get("numTicket", ticket),
                    "codLibro": cod_libro,
                }
            if estado == "6":
                # Sin datos para este periodo en la propuesta
                logger.info("SIRE ticket %s: sin datos (estado=06) for periodo=%s", ticket, periodo)
                return None
            if estado == "5":
                logger.warning("SIRE ticket %s failed (estado=5) for periodo=%s — no data", ticket, periodo)
                return None

        logger.warning(
            "SIRE ticket %s timed out after %ss for periodo=%s — treating as no data",
            ticket, _TICKET_MAX_POLLS * _TICKET_POLL_INTERVAL, periodo,
        )
        return None

    async def _download_report(self, meta: dict, headers: dict) -> bytes:
        dl_headers = {**headers, "Accept": "*/*"}
        dl_url = f"{_BASE}/rvierce/gestionprocesosmasivos/web/masivo/archivoreporte"
        async with httpx.AsyncClient(timeout=30) as client:
            try:
                resp = await client.get(
                    dl_url,
                    params={k: v for k, v in meta.items() if v},
                    headers=dl_headers,
                )
            except httpx.RequestError as exc:
                raise SireClientError(f"Network error downloading report: {exc}") from exc

        if resp.status_code != 200:
            raise SireClientError(f"SIRE download {resp.status_code}: {resp.text[:200]}")
        return resp.content

    # ------------------------------------------------------------------
    # Parse binary response (ZIP containing CSV/TXT, or direct CSV)
    # ------------------------------------------------------------------

    def _parse_binary_response(self, data: bytes) -> list[dict]:
        if not data:
            return []

        # Try ZIP first
        if data[:2] == b"PK":
            return self._parse_zip_csv(data)

        # Try direct CSV/TXT
        try:
            text = data.decode("latin-1", errors="replace")
            return self._parse_csv_text(text)
        except Exception as exc:
            raise SireClientError(f"Could not parse SIRE response: {exc}") from exc

    def _parse_zip_csv(self, zip_bytes: bytes) -> list[dict]:
        try:
            with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
                csv_name = next(
                    (n for n in zf.namelist() if n.lower().endswith((".csv", ".txt"))),
                    None,
                )
                if not csv_name:
                    logger.warning("SIRE ZIP has no CSV/TXT: %s", zf.namelist())
                    return []
                raw = zf.read(csv_name).decode("latin-1", errors="replace")
        except zipfile.BadZipFile:
            raise SireClientError("SIRE download is not a valid ZIP file")
        return self._parse_csv_text(raw)

    def _parse_csv_text(self, text: str) -> list[dict]:
        rows = []
        delimiter = "|" if "|" in text[:500] else ","
        reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
        headers_logged = False
        for row in reader:
            if not headers_logged:
                logger.info("SIRE CSV columns (%s-delim): %s", delimiter, list(row.keys()))
                headers_logged = True
            rows.append({k.strip(): (v or "").strip() for k, v in row.items() if k})
        if not headers_logged:
            # No rows — log raw first 300 chars so we can see what SIRE returned
            logger.warning("SIRE CSV: 0 rows parsed. Raw content: %s", text[:300])
        logger.info("SIRE parsed %d rows", len(rows))
        return rows

    # ------------------------------------------------------------------

    @staticmethod
    def _load_fixture() -> dict:
        with open(_FIXTURES_PATH, encoding="utf-8") as f:
            return json.load(f)
