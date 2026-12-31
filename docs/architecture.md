# Architecture — FileSure Company Story

## 1. Guiding Principles

1. **Deterministic authority:** Every INR conversion, margin, YoY delta, revision selection, deduplication, and anomaly flag is computed in pure TypeScript functions under `src/lib/`. No LLM or AI layer is ever the authority for financial numbers.
2. **Source immutability & zero silent mutation:** `public/data/filings.json` is never modified. Every normalized record preserves its `rowIndex`, raw JSON object (`raw`), original unit, original value, and original date string.
3. **Explicit uncertainty:** Confirmed data-quality defects (`confirmed`), suspected anomalies needing source verification (`suspicious`), and real business/timing context (`contextual`) are modeled as distinct categories so users never confuse a business loss with data corruption or unproven suspicion with fraud.
4. **Lightweight frontend-only stack:** Pure client-side React + TypeScript + Vite with Tailwind CSS, Recharts, Lucide React, and React Router. No backend is required.

---

## 2. Layered Data Flow

```text
public/data/filings.json   (immutable source artifact)
          │
          ▼
src/data/loadFilings.ts    (fetch + minimal structural check)
          │
          ▼
src/lib/                   (pure, deterministic, framework-free domain layer)
  ├── units.ts             (explicit unit multipliers, exact decimal scaling, display formatter)
  ├── dates.ts             (ISO & DD/MM/YYYY validation, FY enumeration, adjacency checks)
  ├── validation.ts        (schema & field validation without throwing or dropping rows)
  ├── normalizeFilings.ts  (dedup, revision selection, continuous FY series, directors/loans/capital)
  └── anomalies.ts         (rule-based anomaly & contextual observation detector)
          │
          ▼
CompanyDatasetSummary      (typed contract consumed by hooks and UI features)
          │
          ▼
src/hooks/  →  src/features/  →  src/pages/
```

---

## 3. Directory Structure

```text
public/
  data/
    filings.json           # Unmodified original dataset
src/
  components/              # Shared reusable UI primitives (Phase 2)
  features/
    company-overview/      # Executive story, KPIs, directors, capital summary (Phase 2)
    financials/            # Revenue/profit/margin charts, YoY table, gap rendering (Phase 2)
    timeline/              # Chronological filing & corporate event timeline (Phase 2)
    data-quality/          # Audit findings browser, severity/verification filters (Phase 2)
    filings/               # Full searchable raw + normalized filing ledger & inspector (Phase 2)
  data/
    loadFilings.ts         # Dataset loader calling normalizeDataset()
  lib/
    units.ts               # Exact INR conversion & display-only formatters
    dates.ts               # Date normalization & Indian FY helpers
    validation.ts          # Non-destructive raw record validation
    normalizeFilings.ts    # Core transformation pipeline
    anomalies.ts           # Deterministic anomaly & context detector
    *.test.ts              # Vitest unit tests
  types/
    filings.ts             # Raw, normalized, annual financial, and anomaly types
  hooks/                   # React data hooks (Phase 2)
  pages/                   # Route-level page compositions (Phase 2)
docs/
  data-audit.md            # Complete empirical dataset audit & anomaly log
  architecture.md          # This document
ai-chats/                  # AI steering logs & review history
```

---

## 4. Key Engineering Decisions

### 4.1 Exact Decimal Scaling (`src/lib/units.ts`)
JavaScript floating-point multiplication introduces artifacts (`4.1 * 100000 === 409999.99999999994`; `1124.6 * 100000 === 112459999.99999999`). `convertToInr()` shifts the decimal point via string manipulation using explicit integer exponents (`rupees = 0`, `lakhs = 5`, `crores = 7`), guaranteeing exact unrounded INR numbers while preserving sub-rupee decimals if ever encountered. Rounding happens strictly inside `formatInr()` at render time.

### 4.2 Non-Destructive Status Model (`src/types/filings.ts`)
Rather than deleting duplicates, superseded revisions, or malformed rows, every raw record carries a `status`:
- `primary` — included in primary KPIs, charts, and active timeline facts.
- `superseded` — earlier `Accounts` filing replaced by a later valid revision for the same FY.
- `duplicate` — repeated filing ID resolved to a canonical primary entry.
- `invalid` — failed validation rules; excluded from aggregations while preserved for audit inspection.

### 4.3 Continuous FY Span & Gap-Safe Growth
`normalizeDataset()` enumerates every FY between the earliest and latest observed FY (`2016-17` through `2024-25`). Missing years (`2020-21`) appear as explicit rows with `isMissing: true` and `null` metrics. YoY calculations check `isAdjacentFinancialYear()` and `!prev.isMissing` so growth is never silently computed across a missing year. When prior-year profit is zero or negative, absolute INR change is preserved while percentage change is suppressed with an explicit rationale.

### 4.4 Deterministic Anomaly Classification
`detectAnomalies()` is data-driven (not hardcoded to specific IDs like `S1239` or `S1190`). It evaluates duplicate IDs, non-ISO dates, superseded revisions, missing FYs, mixed units, extreme YoY movements with margin-stability checks, loan repayment-before-registration chronology, raw array disorder, late filings, missing Annual returns, negative-profit years, and incomplete share allotment context.

### 4.5 Test Strategy & TypeScript Boundaries
- Pure domain modules run in Vitest's fast `node` environment with zero DOM overhead.
- `tsconfig.app.json` strictly checks browser code without Node globals; `tsconfig.node.json` checks Vite/Vitest configs and `src/**/*.test.ts` with `@types/node`.
- Both the real `public/data/filings.json` dataset and synthetic edge-case fixtures (invalid calendar dates, missing revenue/profit, unknown units, conflicting duplicate IDs, same-day revisions) are covered by unit tests.
- Phase 2 UI features will consume `CompanyDatasetSummary` cleanly; Recharts and React Router are already installed for Phase 2 without adding unused dependencies.
