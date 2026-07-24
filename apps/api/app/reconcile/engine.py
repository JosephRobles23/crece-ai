"""Reconciliation engine: weighted score + subset-sum for detracciones.

Pure logic — zero I/O.  The engine takes plain dicts and returns scores.
"""

from __future__ import annotations

import itertools
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from difflib import SequenceMatcher

_WEIGHTS: dict[str, float] = {
    "monto": 0.35,
    "contraparte": 0.25,
    "referencia": 0.20,
    "fecha": 0.15,
    "moneda": 0.05,
}

_TOLERANCE_PEN = Decimal("0.50")
_CREDIT_WINDOW_DAYS = 30
_MAX_CANDIDATES_SUBSET = 20  # avoid combinatorial explosion


@dataclass
class MatchScore:
    total: float
    breakdown: dict[str, float] = field(default_factory=dict)


@dataclass
class SubsetMatch:
    movements: list[dict]
    score: MatchScore
    roles: list[str]  # PAGO_NETO | DETRACCION


class ReconciliationEngine:
    """Weighted scoring engine for comprobante ↔ bank movement matching."""

    def __init__(self, weights: dict[str, float] | None = None) -> None:
        self._w = weights or _WEIGHTS

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def score(self, comprobante: dict, movements: list[dict]) -> MatchScore:
        """Compute a weighted match score for a comprobante ↔ movement(s) pair."""
        breakdown = {
            "monto": self._score_monto(comprobante, movements),
            "contraparte": self._score_contraparte(comprobante, movements),
            "referencia": self._score_referencia(comprobante, movements),
            "fecha": self._score_fecha(comprobante, movements),
            "moneda": self._score_moneda(comprobante, movements),
        }
        total = sum(breakdown[k] * self._w[k] for k in breakdown)
        return MatchScore(total=round(total, 3), breakdown=breakdown)

    def find_subset_matches(
        self,
        comprobante: dict,
        candidates: list[dict],
        max_movements: int = 3,
    ) -> list[SubsetMatch]:
        """Find combinations of 1..max_movements bank movements that sum
        within tolerance of the comprobante total, ranked by score desc.
        """
        total_cp = self._to_decimal(comprobante.get("total"))
        if total_cp is None:
            return []

        # Pre-filter to the 20 candidates closest in monto to reduce combinations
        pruned = sorted(
            candidates,
            key=lambda m: abs(self._to_decimal(m.get("monto")) or Decimal(0) - total_cp),
        )[:_MAX_CANDIDATES_SUBSET]

        results: list[SubsetMatch] = []
        for r in range(1, max_movements + 1):
            for combo in itertools.combinations(pruned, r):
                combo_list = list(combo)
                suma = sum(self._to_decimal(m.get("monto")) or Decimal(0) for m in combo_list)
                if abs(suma - total_cp) <= _TOLERANCE_PEN:
                    sc = self.score(comprobante, combo_list)
                    roles = self._assign_roles(combo_list)
                    results.append(SubsetMatch(movements=combo_list, score=sc, roles=roles))

        results.sort(key=lambda x: x.score.total, reverse=True)
        return results

    # ------------------------------------------------------------------
    # Scoring criteria
    # ------------------------------------------------------------------

    def _score_monto(self, comprobante: dict, movements: list[dict]) -> float:
        total_cp = self._to_decimal(comprobante.get("total"))
        if total_cp is None or total_cp == 0:
            return 0.0
        suma = sum(self._to_decimal(m.get("monto")) or Decimal(0) for m in movements)
        diff = abs(suma - total_cp)
        if diff <= _TOLERANCE_PEN:
            return 1.0
        # Linear decay: 0 points when diff >= 20% of the total
        threshold = total_cp * Decimal("0.20")
        if diff >= threshold:
            return 0.0
        return float(1 - diff / threshold)

    def _score_contraparte(self, comprobante: dict, movements: list[dict]) -> float:
        ruc = (comprobante.get("ruc_contraparte") or "").strip()
        razon = (comprobante.get("razon_social_contraparte") or "").upper()

        best = 0.0
        for m in movements:
            glosa = (m.get("glosa") or "").upper()
            # Exact RUC match in glosa
            if ruc and ruc in glosa:
                return 1.0
            # Fuzzy name match
            if razon:
                ratio = SequenceMatcher(None, razon, glosa).ratio()
                best = max(best, ratio)
        return best

    def _score_referencia(self, comprobante: dict, movements: list[dict]) -> float:
        serie = (comprobante.get("serie") or "").strip()
        numero = (comprobante.get("numero") or "").strip().lstrip("0")

        for m in movements:
            glosa = (m.get("glosa") or "").upper()
            if serie and serie.upper() in glosa and numero and numero in glosa:
                return 1.0
            if numero and len(numero) >= 4 and numero in glosa:
                return 0.7
        return 0.0

    def _score_fecha(self, comprobante: dict, movements: list[dict]) -> float:
        vcto = self._parse_date(comprobante.get("fecha_vcto"))
        emision = self._parse_date(comprobante.get("fecha_emision"))
        ref_date = vcto or emision
        if not ref_date:
            return 0.5  # neutral when no date available

        best = 0.0
        for m in movements:
            mov_date = self._parse_date(m.get("fecha"))
            if not mov_date:
                continue
            diff_days = abs((mov_date - ref_date).days)
            if diff_days == 0:
                return 1.0
            if diff_days <= _CREDIT_WINDOW_DAYS:
                best = max(best, 1 - diff_days / _CREDIT_WINDOW_DAYS)
        return best

    def _score_moneda(self, comprobante: dict, movements: list[dict]) -> float:
        cp_moneda = (comprobante.get("moneda") or "PEN").strip().upper()
        for m in movements:
            if (m.get("moneda") or "PEN").strip().upper() == cp_moneda:
                return 1.0
        # bank_movements don't always carry moneda — default to match
        return 1.0

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _to_decimal(value) -> Decimal | None:
        if value is None:
            return None
        try:
            return Decimal(str(value))
        except InvalidOperation:
            return None

    @staticmethod
    def _parse_date(value) -> date | None:
        if isinstance(value, date):
            return value
        if not value:
            return None
        s = str(value).strip()
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
            try:
                return datetime.strptime(s, fmt).date()
            except ValueError:
                continue
        return None

    @staticmethod
    def _assign_roles(movements: list[dict]) -> list[str]:
        if len(movements) == 1:
            return ["PAGO_NETO"]
        sorted_by_monto = sorted(
            movements,
            key=lambda m: float(m.get("monto") or 0),
            reverse=True,
        )
        roles = ["PAGO_NETO"] * (len(sorted_by_monto) - 1) + ["DETRACCION"]
        # Re-align to original order
        role_map = {id(m): r for m, r in zip(sorted_by_monto, roles)}
        return [role_map[id(m)] for m in movements]
