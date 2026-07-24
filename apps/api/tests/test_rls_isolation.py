"""
RLS Isolation test contract.

These tests verify that Tenant A cannot see Tenant B's data.
They require a running Supabase instance with the seed data loaded.
Run with: pytest tests/test_rls_isolation.py -m integration
"""
import pytest

pytestmark = pytest.mark.integration


# -- Seed identifiers (must match supabase/seed.sql) --
TENANT_A_ID = "a1111111-1111-1111-1111-111111111111"
TENANT_B_ID = "b2222222-2222-2222-2222-222222222222"
COMPANY_A_ID = "a0000000-0000-0000-0000-000000000001"
COMPANY_B_ID = "b0000000-0000-0000-0000-000000000002"


def test_tenant_a_cannot_see_tenant_b_companies():
    """Querying as Tenant A should return zero rows from Tenant B."""
    # Will be implemented when Supabase is connected (JOS-10)
    pass


def test_tenant_a_sees_own_data():
    """Querying as Tenant A should return their own company."""
    # Will be implemented when Supabase is connected (JOS-10)
    pass


def test_tenant_b_cannot_see_tenant_a_companies():
    """Querying as Tenant B should return zero rows from Tenant A."""
    # Will be implemented when Supabase is connected (JOS-10)
    pass


def test_profiles_isolated_by_tenant():
    """A user in Tenant A should not see profiles from Tenant B."""
    # Will be implemented when Supabase is connected (JOS-10)
    pass
