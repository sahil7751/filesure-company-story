# FileSure — Tarangini Packaging Company Story

A frontend corporate intelligence application that transforms MCA-style filings for **Tarangini Packaging Private Limited** (fictional sample dataset) into an auditable, one-minute business story with deterministic financial normalization and anomaly detection.

- **Live Demo:** `[Add deployed Vercel URL here]`
- **Repository:** `filesure-company-story`
- **Source Dataset:** `public/data/filings.json` (unmodified original; note: *"This company and every figure are made up."*)

---

## Features

1. **Company Overview (`/`)**
   - Fictional sample-data disclaimer, incorporation date, active directors, and filing coverage summary.
   - Latest available normalized KPIs (`FY 2024–25` revenue, profit, profit margin, and total raw record count).
   - Deterministic **1-Minute Business Story** covering early performance, growth periods, loss years, management/ownership shifts, latest position, and unusual movements without inventing causes.
   - Compact Annual Revenue Snapshot chart, Capital & Governance summary, key data-quality warnings, and chronological milestones.

2. **Financial Performance (`/financials`)**
   - Interactive financial year focus selector with detailed breakdown and revision lineage.
   - Three Recharts visualizations: Annual Revenue, Annual Net Profit/Loss, and Net Profit Margin Trend (line intentionally breaks across missing `FY 2020–21`).
   - Explicit warning banner keeping `FY 2023–24` (`S1239`) authoritative as reported (`₹8.91 L / ₹0.77 L`) alongside a clearly separated, non-authoritative unit-check note.
   - Year-by-year normalized table showing original units, exact INR values, margins, YoY deltas, gap-blocked comparisons, and flags.

3. **Company Timeline (`/timeline`)**
   - All filing events sorted strictly by **normalized ISO filing date** (never raw source order or filing ID alone).
   - Category filters (`Financials`, `Governance`, `Capital & Debt`, `Compliance`) and toggle for duplicate/superseded records.
   - Inline chronology warning for `S1190` (`30 Jun 2019` repayment preceding `20 Jan 2020` registration `S1102`) and explicit gap marker for missing `FY 2020–21`.

4. **Data Quality & Anomalies (`/data-quality`)**
   - Methodology overview explaining non-destructive handling and neutral framing.
   - Filterable list of all 14 detected findings across severity (`critical`, `high`, `medium`, `low`, `info`) and verification status (`confirmed`, `suspicious`, `contextual`).
   - Expandable evidence cards with original JSON values, affected filing IDs linking directly to the ledger, and handling explanations.

5. **Complete Filings Ledger (`/filings`)**
   - Searchable, filterable, sortable explorer of all 19 raw filing records (including duplicate and superseded entries).
   - URL query sync (`?q=S1239`) for deep-linking from other views.
   - Responsive desktop table and mobile stacked cards with an **Original Filing Inspector Drawer** displaying normalized vs original values, linked audit findings, and copyable verbatim JSON.

---

## Technology Stack

- **React 19** + **TypeScript 5.8** (strict mode)
- **Vite 6**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Recharts 2** (responsive charts with custom tooltips)
- **Lucide React** (icons)
- **React Router 7** (`BrowserRouter` with Vercel SPA fallback)
- **Vitest 3** (unit testing in Node environment)

No backend server or LLM API is required.

---

## Architecture Overview

```text
public/data/filings.json   (immutable original source dataset)
          │
          ▼
src/data/loadFilings.ts    (fetch + minimal structural guard)
          │
          ▼
src/lib/                   (pure, deterministic domain layer)
  ├── units.ts             (explicit unit multipliers & exact decimal INR scaling)
  ├── dates.ts             (ISO & DD/MM/YYYY validation, FY enumeration, adjacency checks)
  ├── validation.ts        (non-destructive field & schema validation)
  ├── normalizeFilings.ts  (dedup, revision selection, continuous FY series, directors/loans/capital)
  ├── anomalies.ts         (rule-based anomaly & contextual observation engine)
  └── narrative.ts         (deterministic story copy & display formatters)
          │
          ▼
CompanyDatasetSummary      (typed contract consumed by hooks & pages)
          │
          ▼
src/hooks/  →  src/components/  →  src/pages/
```

For full architectural rationale and the empirical audit of all 19 filings, see:
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/data-audit.md`](docs/data-audit.md)

---

## Dataset Processing Methodology

### Financial Normalization
- All financial figures are converted to exact INR using explicit unit exponents:
  - `rupees` = `1` (`10^0`)
  - `lakhs` = `100,000` (`10^5`)
  - `crores` = `10,000,000` (`10^7`)
- Scaling uses **exact decimal string shifting** (`src/lib/units.ts`) to prevent IEEE-754 floating-point drift (for example, `4.1 * 100000` becomes exact `410000` rather than `409999.99999999994`).
- Calculations never round intermediate values; rounding occurs only during display formatting (`formatInr`).
- Original values and unit labels are preserved on every normalized `Accounts` record.

### Duplicate & Revised Filings
Every raw record stays accessible with an explicit pipeline `status` (`primary`, `superseded`, `duplicate`, or `invalid`) rather than being deleted:
- **Duplicate IDs (`S1081`):** Row `6` (`29/10/2019`) and row `7` (`2019-10-29`) carry identical financial data on the same calendar date. The canonical ISO-dated row (`row 7`) is retained as `primary`, while `row 6` is marked `duplicate` and kept in the audit trail. Conflicting-payload duplicate IDs are flagged `critical` without auto-discarding.
- **Revised Accounts (`S1171` vs `S1166`):** Per financial year, deduplicated valid `Accounts` are ordered by normalized ISO filing date, explicit `"Revised"` note tie-breaker, ID sequence, and row index. `S1171` (`2022-12-15`, `"Revised"`) is selected as `primary` for `FY 2021–22`, while `S1166` (`2022-10-27`) is preserved as `superseded`. Multiple versions are never summed.

### Missing Financial Years
- The continuous FY span (`2016–17` through `2024–25`) is enumerated explicitly.
- Missing `FY 2020–21` appears as an explicit row with `isMissing: true` and `null` financial metrics—never plotted as zero and never interpolated.
- Year-over-year growth checks strict financial-year adjacency and blocks calculation across gaps (`FY 2021–22` YoY deltas are `null` with an explicit reason).
- When prior-year profit is zero or negative (`FY 2016–17 → FY 2017–18`), absolute INR change (`+₹7.20 L`) is preserved while percentage change is suppressed to avoid misleading ratios.

### Anomaly Detection Approach
`src/lib/anomalies.ts` evaluates deterministic, data-driven rules (not hardcoded to specific IDs) and separates findings into three verification categories:
- **Confirmed** — objectively verifiable from the JSON (`S1081` duplicate & non-ISO date, `S1171`/`S1166` revision, missing `FY 2020–21`, mixed units, raw array ordering, missing Annual returns).
- **Suspicious** — statistical or chronological anomalies requiring source verification, never overwritten or framed as proven fraud (`S1239` suspected unit-label mismatch with flat ~8.6% margin, `S1190` loan repayment dated 204 days before `S1102` registration).
- **Contextual** — real business or timing observations, not data defects (partial first year `FY 2016–17`, negative-profit years `FY 2016–17` and `FY 2019–20`, late `FY 2019–20` filing timing, `S1077` allotment lacking face value/pre-allotment share count).

---

## Local Installation & Running

**Prerequisites:** Node.js (tested on Node `v24`) and npm.

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build production bundle (runs tsc -b && vite build)
npm run build

# Preview production build locally
npm run preview
```

---

## Testing

```bash
# Run all unit tests once
npm test

# Watch mode
npm run test:watch

# Type-check only
npm run typecheck
```

Unit tests cover exact financial unit conversion, date & leap-year validation, duplicate detection, revision selection, missing-year YoY blocking, margins, loss years, anomaly detection (`S1239`, `S1190`), synthetic malformed/conflicting records, and deterministic narrative helpers.

---

## Deployment (Vercel)

`vercel.json` configures Vite builds into `dist/` and SPA fallback rewrites to `/index.html` (excluding `/assets/` and `/data/`) so direct navigation or page reloads on `/financials`, `/timeline`, `/data-quality`, and `/filings` resolve properly.

---

## Project Limitations

- **Fictional sample dataset:** All company information and figures are synthetic; no live MCA API integration is included.
- **Unverified external evidence:** Suspected anomalies (`S1239` unit label, `S1190` repayment date) cannot be conclusively confirmed without original source PDFs/AOC-4 filings, so reported values are preserved unchanged.
- **Missing filings & metadata:** `FY 2020–21` Accounts, 6 Annual returns, loan reference IDs, and Incorporation face value/share count are absent from the source JSON and are not inferred.
- **Bundle size & chart library:** The production JS bundle triggers Vite's default 500 kB chunk-size warning because Recharts and all 5 routes ship together (code-splitting is not enabled). The app uses `recharts@2.15.4`, which emits a deprecation notice recommending v3 in future upgrades.
- **Client-side only:** No authentication, persistence layer, or backend is included.
