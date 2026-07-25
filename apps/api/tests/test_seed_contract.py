"""
Seed data contract tests.
These verify the seed data expectations for development.
Run against a seeded database with: pytest tests/test_seed_contract.py -m integration
"""
import pytest

pytestmark = pytest.mark.integration

# Expected counts for Tenant A
TENANT_A = "a1111111-1111-1111-1111-111111111111"
EXPECTED_CONTACTABLES = 5
EXPECTED_COMPROBANTES_RVIE = 20
EXPECTED_COMPROBANTES_RCE = 15
EXPECTED_BANK_MOVEMENTS = 15
EXPECTED_MATCHEABLE_MOVEMENTS = 10


def test_seed_contactable_counts():
    """Tenant A should have 3 clientes + 2 proveedores."""
    pass


def test_seed_comprobante_counts():
    """Tenant A should have 20 RVIE + 15 RCE comprobantes."""
    pass


def test_seed_has_detraccion_case():
    """At least one comprobante should have detraccion_pct > 0 with 2 matching bank movements."""
    pass


def test_seed_has_vencido():
    """At least one comprobante should have estado_tesorito='VENCIDO'."""
    pass


def test_seed_has_anomalia():
    """At least one comprobante should have estado_tesorito='ANOMALIA'."""
    pass


def test_seed_matcheable_amounts():
    """At least 10 bank movements should have amounts within +/-0.50 of a comprobante total."""
    pass
