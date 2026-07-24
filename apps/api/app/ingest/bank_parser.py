"""Bank statement parser: PDF and Excel → list of bank movement dicts.

Supports BCP and BBVA Excel formats, and pdfplumber-based PDF parsing.
Returns normalized rows ready for upsert into bank_movements.
"""

from __future__ import annotations

import io
import re
from datetime import date
from decimal import Decimal, InvalidOperation


class ParseError(Exception):
    """Raised when the file cannot be parsed as a bank statement."""


class BankParser:
    """Parse bank statement files (PDF or Excel) into movement dicts."""

    # ---------------------------------------------------------------------------
    # Excel
    # ---------------------------------------------------------------------------

    def parse_excel(self, file_bytes: bytes, banco: str) -> list[dict]:
        try:
            import openpyxl
        except ImportError as exc:
            raise ParseError("openpyxl is required to parse Excel files") from exc

        try:
            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
        except Exception as exc:
            raise ParseError(f"Could not open Excel file: {exc}") from exc

        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        if not rows:
            raise ParseError("Excel file is empty")

        header_idx, col_map = self._detect_excel_headers(rows)
        if header_idx is None:
            raise ParseError("Could not detect header row — expected columns: Fecha, Glosa/Descripcion, Monto")

        movements = []
        for row in rows[header_idx + 1 :]:
            if all(cell is None for cell in row):
                continue
            parsed = self._parse_excel_row(row, col_map, banco)
            if parsed:
                movements.append(parsed)

        if not movements:
            raise ParseError("No movements found in Excel file")
        return movements

    def _detect_excel_headers(self, rows: list) -> tuple[int | None, dict]:
        """Find the header row and map column names to indices."""
        keywords = {
            "fecha": ["fecha", "date"],
            "glosa": ["glosa", "descripcion", "descripción", "concepto", "detalle"],
            "monto": ["monto", "importe", "amount"],
            "nro_operacion": ["nro", "operacion", "operación", "número", "numero", "referencia"],
            "abono": ["abono", "crédito", "credito", "haber"],
            "cargo": ["cargo", "débito", "debito", "debe"],
        }
        for idx, row in enumerate(rows[:20]):
            lower_row = [str(c).lower().strip() if c is not None else "" for c in row]
            col_map: dict[str, int] = {}
            for key, kws in keywords.items():
                for col_idx, cell in enumerate(lower_row):
                    if any(kw in cell for kw in kws) and key not in col_map:
                        col_map[key] = col_idx
                        break
            if "fecha" in col_map and "glosa" in col_map:
                return idx, col_map
        return None, {}

    def _parse_excel_row(self, row: tuple, col_map: dict, banco: str) -> dict | None:
        def get(key: str):
            idx = col_map.get(key)
            return row[idx] if idx is not None and idx < len(row) else None

        raw_fecha = get("fecha")
        raw_glosa = get("glosa")

        if not raw_fecha or not raw_glosa:
            return None

        fecha = self._parse_date(raw_fecha)
        if not fecha:
            return None

        glosa = self._normalize_glosa(str(raw_glosa))
        if self._is_total_row(glosa):
            return None

        # Determine amount and direction
        abono_val = get("abono")
        cargo_val = get("cargo")
        monto_val = get("monto")

        if abono_val and self._to_decimal(abono_val):
            monto = self._to_decimal(abono_val)
            direccion = "ABONO"
        elif cargo_val and self._to_decimal(cargo_val):
            monto = self._to_decimal(cargo_val)
            direccion = "CARGO"
        elif monto_val is not None:
            raw = self._to_decimal(monto_val)
            if raw is None:
                return None
            if raw >= 0:
                monto, direccion = raw, "ABONO"
            else:
                monto, direccion = abs(raw), "CARGO"
        else:
            return None

        nro_op = get("nro_operacion")
        if not nro_op:
            nro_op = self._extract_nro_operacion(glosa)

        return {
            "banco": banco,
            "fecha": fecha.isoformat(),
            "glosa": glosa,
            "nro_operacion": str(nro_op).strip() if nro_op else None,
            "monto": float(monto),
            "direccion": direccion,
            "area": "TESORERIA",
            "conciliado": False,
        }

    # ---------------------------------------------------------------------------
    # PDF
    # ---------------------------------------------------------------------------

    def parse_pdf(self, file_bytes: bytes, banco: str) -> list[dict]:
        try:
            import pdfplumber
        except ImportError as exc:
            raise ParseError("pdfplumber is required to parse PDF files") from exc

        movements = []
        try:
            with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
                for page in pdf.pages:
                    tables = page.extract_tables()
                    for table in tables:
                        rows = self._parse_pdf_table(table, banco)
                        movements.extend(rows)
        except ParseError:
            raise
        except Exception as exc:
            raise ParseError(f"Could not parse PDF: {exc}") from exc

        if not movements:
            raise ParseError("No movements found in PDF — try uploading as Excel")
        return movements

    def _parse_pdf_table(self, table: list[list], banco: str) -> list[dict]:
        if not table or len(table) < 2:
            return []

        header_idx, col_map = self._detect_excel_headers(
            [tuple(cell or "" for cell in row) for row in table]
        )
        if header_idx is None:
            return []

        results = []
        for row in table[header_idx + 1 :]:
            parsed = self._parse_excel_row(
                tuple(cell or "" for cell in row), col_map, banco
            )
            if parsed:
                results.append(parsed)
        return results

    # ---------------------------------------------------------------------------
    # Shared utilities
    # ---------------------------------------------------------------------------

    @staticmethod
    def _parse_date(value) -> date | None:
        if isinstance(value, date):
            return value
        s = str(value).strip()
        for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%y"):
            try:
                from datetime import datetime

                return datetime.strptime(s, fmt).date()
            except ValueError:
                continue
        return None

    @staticmethod
    def _to_decimal(value) -> Decimal | None:
        if value is None or str(value).strip() in ("", "-"):
            return None
        s = re.sub(r"[^\d.,\-]", "", str(value))
        # Handle thousands separator: 1,234.56 or 1.234,56
        if "," in s and "." in s:
            if s.index(",") < s.index("."):
                s = s.replace(",", "")
            else:
                s = s.replace(".", "").replace(",", ".")
        elif "," in s:
            s = s.replace(",", ".")
        try:
            return Decimal(s)
        except InvalidOperation:
            return None

    @staticmethod
    def _normalize_glosa(raw: str) -> str:
        return " ".join(raw.split())

    @staticmethod
    def _is_total_row(glosa: str) -> bool:
        upper = glosa.upper()
        return any(kw in upper for kw in ("TOTAL", "SALDO", "SUBTOTAL", "BALANCE"))

    @staticmethod
    def _extract_nro_operacion(glosa: str) -> str | None:
        match = re.search(r"\b(\d{6,})\b", glosa)
        return match.group(1) if match else None