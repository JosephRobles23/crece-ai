# ADR-0002: Controlled Query Builder for Viz Tools

**Status:** Accepted
**Date:** 2026-06-24
**Decision makers:** Joseph Robles (Product/Dev Lead)

## Context

Krece's chat agent needs to render dynamic visualizations (charts, tables, KPI cards) based on ad-hoc user questions. The original architecture rule was "no raw SQL from the agent" — the agent uses parameterized tools or views with RLS.

To deliver a conversational BI experience ("WOW factor"), the viz tools need to query data flexibly — not limited to pre-programmed functions or views. The user should be able to ask analytical questions the developer never anticipated.

## Decision

Allow viz tools to execute SQL through a **controlled query builder** that translates declarative specs into parameterized queries. The LLM never writes SQL — it produces a structured spec:

```python
{
  "table": "comprobantes",
  "filters": {"periodo": "202606", "origen": "VENTA"},
  "group_by": "ruc_contraparte",
  "aggregate": "sum:total",
  "order_by": "total:desc",
  "limit": 10
}
```

The query builder translates this to parameterized SQL internally.

### Security controls

1. **Allowlist of tables** — only business tables (comprobantes, bank_movements, contactables, cash_flow_entries, reconciliations). Never auth/credentials/system tables.
2. **Allowlist of columns per table** — restricts which columns can be filtered, grouped, or aggregated.
3. **Predefined operations only** — sum, count, avg, min, max. No arbitrary SQL functions.
4. **Parameterized filters** — never string concatenation. All values passed as query parameters.
5. **RLS enforcement** — Postgres row-level security filters by tenant_id on every query, regardless of what the query builder produces.
6. **Result limits** — max 1000 rows returned, 5-second query timeout.
7. **No arbitrary JOINs** — queries operate on a single table at a time.

## Alternatives considered

- **Pre-defined views only:** Safer, but limits analytics to what the developer anticipated. Kills the "ask anything" WOW factor.
- **Raw SQL generation:** Maximum flexibility but unacceptable security risk for a multi-tenant financial SaaS.

## Consequences

- **Positive:** Users get conversational BI — ad-hoc analytical questions produce the right visualization without developer intervention. Cross-domain analytics work naturally.
- **Negative:** The query builder is a security-critical component. Any bug in the allowlist or parameterization is a potential data exposure. Requires thorough testing and review.
- **Governance:** The allowlist of tables and columns must be reviewed when new tables are added. The query builder module is a security boundary — changes require careful review.
