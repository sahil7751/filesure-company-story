# Data Audit — Tarangini Packaging Private Limited

- **Source URL:** `https://careers.filesure.in/public/data/filings.json`
- **Local copy (immutable):** `public/data/filings.json`
- **File size:** 3,164 bytes
- **SHA-256 checksum:** `ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c`
- **Dataset disclaimer (`note`):** `"This company and every figure are made up."`
- **Company name (`company`):** `Tarangini Packaging Private Limited`

---

## 1. Dataset Inventory

| Metric | Count | Details |
| --- | ---: | --- |
| Total raw records | **19** | Array indices `0`–`18` |
| Unique filing IDs | **18** | `S1081` appears twice (rows `6` and `7`) |
| Duplicate records | **1** | `S1081` row `6` (`filed: "29/10/2019"`) |
| Superseded records | **1** | `S1166` (original FY 2021-22 Accounts, superseded by `S1171`) |
| Invalid / malformed records | **0** | Validation rules exist and are unit-tested with synthetic fixtures |
| Distinct filing form types | **8** | Listed below |
| Financial years with Accounts | **8** | `2016-17`, `2017-18`, `2018-19`, `2019-20`, `2021-22`, `2022-23`, `2023-24`, `2024-25` |
| Financial years missing Accounts | **1** | `2020-21` |
| Financial years with Annual return | **3** | `2016-17`, `2017-18`, `2022-23` |
| Financial years missing Annual return | **6** | `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25` |
| Negative-profit (loss) years | **2** | `2016-17` (-₹3.10 L), `2019-20` (-₹22.60 L) |
| Missing `revenue` or `profit` values | **0** | All 10 `Accounts` records contain finite numeric values |

### Filing Types & Field Inventory

| Form type | Raw count | Fields present | Nullable / optional fields |
| --- | ---: | --- | --- |
| `Incorporation` | 1 | `id`, `form`, `filed`, `financial_year`, `directors` (`string[]`), `capital_inr` | `financial_year` is `null` |
| `Accounts` | 10 | `id`, `form`, `filed`, `financial_year`, `unit`, `revenue`, `profit`, `note` (optional) | `note` present only on `S1171` (`"Revised"`) |
| `Annual return` | 3 | `id`, `form`, `filed`, `financial_year`, `shareholders` | None null in source |
| `Share allotment` | 1 | `id`, `form`, `filed`, `financial_year`, `shares`, `raised_inr` | `financial_year` is `null` |
| `Loan registered` | 1 | `id`, `form`, `filed`, `financial_year`, `lender`, `amount_inr` | `financial_year` is `null` |
| `Director left` | 1 | `id`, `form`, `filed`, `financial_year`, `name` | `financial_year` is `null` |
| `Director joined` | 1 | `id`, `form`, `filed`, `financial_year`, `name` | `financial_year` is `null` |
| `Loan repaid` | 1 | `id`, `form`, `filed`, `financial_year`, `lender`, `amount_inr` | `financial_year` is `null` |

### Date Formats & Array Ordering

- **ISO `YYYY-MM-DD`:** 18 of 19 rows (all valid calendar dates).
- **`DD/MM/YYYY`:** 1 of 19 rows (`S1081`, row `6`: `"29/10/2019"` -> `2019-10-29`).
- **Invalid calendar dates:** 0 rows.
- **Chronological ordering:** The raw array is **not** strictly chronologically ordered:
  - Row `9` (`S1129`, `2021-01-12`) → Row `10` (`S1130`, `2020-12-02`)
  - Row `13` (`S1171`, `2022-12-15`) → Row `14` (`S1190`, `2019-06-30`)
- **ID sequence ordering:** Numeric suffixes (`S1001` → `S1266`) are strictly increasing across the raw array even where filing dates move backward (`S1190` sits between `S1171` in Dec 2022 and `S1204` in Oct 2023).

---

## 2. Complete Raw Record Log

| Row | ID | Form | Filed (raw) | Normalized ISO | FY | Key fields | Pipeline status |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 0 | `S1001` | Incorporation | `2016-07-11` | `2016-07-11` | — | Directors: Meera Joshi, Arvind Rao; Capital: ₹1,00,000 | Primary |
| 1 | `S1014` | Accounts | `2017-10-28` | `2017-10-28` | `2016-17` | `rupees`: rev `1840000`, prof `-310000` | Primary |
| 2 | `S1015` | Annual return | `2017-11-26` | `2017-11-26` | `2016-17` | Shareholders: `2` | Primary |
| 3 | `S1042` | Accounts | `2018-10-30` | `2018-10-30` | `2017-18` | `lakhs`: rev `96.4`, prof `4.1` | Primary |
| 4 | `S1043` | Annual return | `2018-11-29` | `2018-11-29` | `2017-18` | Shareholders: `2` | Primary |
| 5 | `S1077` | Share allotment | `2019-02-15` | `2019-02-15` | — | Shares: `15000`; Raised: ₹45,00,000 | Primary |
| 6 | `S1081` | Accounts | `29/10/2019` | `2019-10-29` | `2018-19` | `lakhs`: rev `214.7`, prof `18.2` | **Duplicate** (kept in audit) |
| 7 | `S1081` | Accounts | `2019-10-29` | `2019-10-29` | `2018-19` | `lakhs`: rev `214.7`, prof `18.2` | Primary |
| 8 | `S1102` | Loan registered | `2020-01-20` | `2020-01-20` | — | Sample Bank; ₹1,20,00,000 | Primary |
| 9 | `S1129` | Accounts | `2021-01-12` | `2021-01-12` | `2019-20` | `lakhs`: rev `198.3`, prof `-22.6` | Primary |
| 10 | `S1130` | Director left | `2020-12-02` | `2020-12-02` | — | Arvind Rao | Primary |
| 11 | `S1131` | Director joined | `2020-12-02` | `2020-12-02` | — | Farah Khan | Primary |
| 12 | `S1166` | Accounts | `2022-10-27` | `2022-10-27` | `2021-22` | `lakhs`: rev `402.9`, prof `31.5` | **Superseded** by `S1171` |
| 13 | `S1171` | Accounts | `2022-12-15` | `2022-12-15` | `2021-22` | `lakhs`: rev `412.9`, prof `29.8`; `note: "Revised"` | Primary |
| 14 | `S1190` | Loan repaid | `2019-06-30` | `2019-06-30` | — | Sample Bank; ₹1,20,00,000 | Primary (**flagged date**) |
| 15 | `S1204` | Accounts | `2023-10-29` | `2023-10-29` | `2022-23` | `crores`: rev `6.38`, prof `0.54` | Primary |
| 16 | `S1205` | Annual return | `2023-11-28` | `2023-11-28` | `2022-23` | Shareholders: `5` | Primary |
| 17 | `S1239` | Accounts | `2024-10-30` | `2024-10-30` | `2023-24` | `lakhs`: rev `8.91`, prof `0.77` | Primary (**flagged unit**) |
| 18 | `S1266` | Accounts | `2025-10-30` | `2025-10-30` | `2024-25` | `lakhs`: rev `1124.6`, prof `102.3` | Primary |

---

## 3. Normalized Annual Financials (Exact INR, Unrounded Calculations)

Values are converted via exact decimal scaling (`rupees = 10^0`, `lakhs = 10^5`, `crores = 10^7`) to eliminate IEEE-754 multiplication errors (e.g. `4.1 * 100000 = 409999.99999999994` becomes exact `410000`, and `1124.6 * 100000` becomes exact `112460000`). Percentages below are rounded to 2 decimals **for display only**.

| FY | Filing | Original unit & raw | Revenue (INR) | Profit (INR) | Margin | YoY Revenue Δ (INR / %) | YoY Profit Δ (INR / %) | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `2016-17` | `S1014` | `rupees` (`1840000` / `-310000`) | `1,840,000` | `-310,000` | `-16.85%` | — | — | Partial first year (inc. `2016-07-11`); loss year; 2 shareholders |
| `2017-18` | `S1042` | `lakhs` (`96.4` / `4.1`) | `9,640,000` | `410,000` | `4.25%` | `+7,800,000` (`+423.91%`) | `+720,000` (pct suppressed: prior < 0) | Full-year vs partial base (`DQ-006`); 2 shareholders |
| `2018-19` | `S1081` | `lakhs` (`214.7` / `18.2`) | `21,470,000` | `1,820,000` | `8.48%` | `+11,830,000` (`+122.72%`) | `+1,410,000` (`+343.90%`) | Duplicate `S1081` deduplicated (`DQ-001`) |
| `2019-20` | `S1129` | `lakhs` (`198.3` / `-22.6`) | `19,830,000` | `-2,260,000` | `-11.40%` | `-1,640,000` (`-7.64%`) | `-4,080,000` (`-224.18%`) | Loss year (`DQ-013`); filed `2021-01-12` (`DQ-011`) |
| `2020-21` | **Missing** | — | — | — | — | — | — | Missing Accounts (`DQ-004`) |
| `2021-22` | `S1171` | `lakhs` (`412.9` / `29.8`) | `41,290,000` | `2,980,000` | `7.22%` | **Blocked** (gap: `2020-21`) | **Blocked** (gap: `2020-21`) | Revised; supersedes `S1166` (`DQ-003`) |
| `2022-23` | `S1204` | `crores` (`6.38` / `0.54`) | `63,800,000` | `5,400,000` | `8.46%` | `+22,510,000` (`+54.52%`) | `+2,420,000` (`+81.21%`) | 5 shareholders (`S1205`) |
| `2023-24` | `S1239` | `lakhs` (`8.91` / `0.77`) | `891,000` | `77,000` | `8.64%` | `-62,909,000` (`-98.60%`) | `-5,323,000` (`-98.57%`) | **Critical flag (`DQ-007`)** — kept as reported |
| `2024-25` | `S1266` | `lakhs` (`1124.6` / `102.3`) | `112,460,000` | `10,230,000` | `9.10%` | `+111,569,000` (`+12,521.77%`) | `+10,153,000` (`+13,185.71%`) | Extreme YoY driven by `S1239` base (`DQ-007`) |

---

## 4. Detected Anomalies & Contextual Observations

Issue IDs match the deterministic output of `detectAnomalies()` in `src/lib/anomalies.ts`.

Verification legend:
- **confirmed** — objectively verifiable directly from the JSON values.
- **suspicious** — strong statistical or chronological anomaly requiring external verification; never treated as proven fraud or overwritten.
- **contextual** — real business event or reporting context, NOT a data error.

| ID | Severity | Verification | Affected IDs / FYs | Original values | Why flagged / suspicious | Recommended handling |
| --- | --- | --- | --- | --- | --- | --- |
| `DQ-001` | Medium | Confirmed | `S1081` (`2018-19`) | Row 6 `filed: "29/10/2019"` vs Row 7 `filed: "2019-10-29"`; identical revenue `214.7`, profit `18.2`, unit `lakhs` | Same filing ID appears twice for the same calendar date with identical financial figures; naive ingestion would double-count FY 2018-19. | Keep canonical ISO-dated row (`row 7`) as primary; retain duplicate (`row 6`) in audit log. |
| `DQ-002` | Low | Confirmed | `S1081` (`2018-19`) | `"29/10/2019"` | Non-ISO `DD/MM/YYYY` format diverges from `YYYY-MM-DD` used in all other 18 rows. | Normalize internally to `2019-10-29`; retain original string in audit UI. |
| `DQ-003` | Medium | Confirmed | `S1166`, `S1171` (`2021-22`) | `S1166` (`2022-10-27`): rev `402.9` L, prof `31.5` L; `S1171` (`2022-12-15`, `"Revised"`): rev `412.9` L, prof `29.8` L | Two Accounts filings exist for FY 2021-22 (+₹10.00 L revenue, -₹1.70 L profit revision). Summing them would double-count revenue/profit. | Use `S1171` for primary metrics; preserve `S1166` marked **Superseded**. |
| `DQ-004` | High | Confirmed | `2020-21` | No Accounts record between `2019-20` (`S1129`) and `2021-22` (`S1171`) | Complete gap in financial reporting for FY 2020-21. | Display explicit gap in charts/tables; block YoY growth across FY 2020-21 → FY 2021-22; never interpolate. |
| `DQ-005` | Info | Confirmed | All 8 primary Accounts | `rupees` (`S1014`), `lakhs` (`S1042`, `S1081`, `S1129`, `S1171`, `S1239`, `S1266`), `crores` (`S1204`) | Mixed monetary units prevent direct comparison or plotting of raw numbers. | Convert deterministically to exact INR; show original unit & figure alongside INR. |
| `DQ-006` | Info | Contextual | `S1014`, `S1042` (`2016-17`, `2017-18`) | FY 2016-17 inc. `2016-07-11` (rev ₹18.40 L) → FY 2017-18 (rev ₹96.40 L, `+423.91%`) | First year covers ~8.7 months after incorporation, inflating raw YoY growth in FY 2017-18. | Annotate FY 2016-17 as a partial operating year. |
| `DQ-007` | **Critical** | **Suspicious** | `S1204`, `S1239`, `S1266` (`2022-23`, `2023-24`, `2024-25`) | `S1204`: `6.38 crores` / `0.54 crores` (8.46% margin); `S1239`: `8.91 lakhs` / `0.77 lakhs` (8.64% margin); `S1266`: `1124.6 lakhs` / `102.3 lakhs` (9.10% margin) | Reported revenue collapses `-98.60%` then rebounds `+12,521.77%`, yet net profit margin stays nearly identical (`8.46% → 8.64% → 9.10%`). If the unit label on `S1239` were `crores` instead of `lakhs`, ₹8.91 Cr / ₹0.77 Cr would sit smoothly between ₹6.38 Cr and ₹11.246 Cr. **Not conclusively verified** without source AOC-4 PDF. | **Do not modify or replace `8.91 lakhs`.** Keep reported value in primary calculations and display a prominent warning badge. Any illustrative "what-if crores" toggle in UI must be clearly separated and labeled non-authoritative. |
| `DQ-008` | **High** | **Suspicious** | `S1102`, `S1190` | `S1102` (`Loan registered`, `Sample Bank`, ₹1.20 Cr): `2020-01-20`; `S1190` (`Loan repaid`, `Sample Bank`, ₹1.20 Cr): `2019-06-30` | Repayment date precedes registration date by **204 days** for the same lender and exact amount. Yet ID sequence places `S1190` between Dec 2022 (`S1171`) and Oct 2023 (`S1204`), suggesting either a mis-entered date on `S1190` or a separate earlier loan whose registration is missing. | Preserve both dates verbatim; never guess/edit the repayment year; surface chronology warning on timeline. |
| `DQ-009` | Low | Confirmed | `S1129`, `S1130` (`2019-20`) | Row 9 `S1129`: `2021-01-12`; Row 10 `S1130`: `2020-12-02` | Raw array is not chronologically ordered; `S1130` (and `S1131`) occurred 41 days earlier than `S1129`. | Sort explicitly by normalized ISO date for timeline views while preserving `rowIndex`. |
| `DQ-010` | Low | Confirmed | `S1171`, `S1190` (`2021-22`) | Row 13 `S1171`: `2022-12-15`; Row 14 `S1190`: `2019-06-30` | Raw array moves backward 1,264 days from `S1171` to `S1190` (linked to `DQ-008`). | Sort explicitly by normalized ISO date and highlight `S1190`'s chronology flag. |
| `DQ-011` | Info | Contextual | `S1129` (`2019-20`) | `filed: "2021-01-12"` (287 days after FY end vs ~210–213 days normally) | Filed ~2.5 months later than typical late-October pattern. Note FY 2019-20 overlapped with COVID-19 disruptions when statutory extensions were broadly issued; timing context only, not wrongdoing. | Display neutrally as a later-than-typical filing date. |
| `DQ-012` | Medium | Confirmed | Annual returns missing for `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25` | Only `S1015` (`2016-17`: 2), `S1043` (`2017-18`: 2), `S1205` (`2022-23`: 5) exist | Shareholder history has 6 missing years; exact year count grew from 2 to 5 cannot be confirmed from Annual returns alone. | Plot reported shareholder points only; do not interpolate missing years. |
| `DQ-013` | Info | Contextual | `S1014` (`2016-17`), `S1129` (`2019-20`) | FY 2016-17 profit: `-₹3.10 L` (`-16.85%`); FY 2019-20 profit: `-₹22.60 L` (`-11.40%`) | Negative-profit years reflect startup phase and FY 2019-20 downturn — business events, **not** data defects. | Show clearly in profitability views separately from data-quality issues. |
| `DQ-014` | Info | Contextual | `S1077` | `shares: 15000`, `raised_inr: 4500000` (implied ₹300/share); `S1001` capital: ₹1,00,000 | Incorporation lacks share count and face value, so equity dilution, post-money share count, and share premium cannot be derived without inventing missing values. | Display only reported share count, total raised, and implied issue price (`₹300/share`). |

### Additional Observation (Not Flagged as an Error)

- **Same-day director transition (`2020-12-02`):** `S1130` (`Director left`: Arvind Rao) and `S1131` (`Director joined`: Farah Khan) occurred on the exact same date. Current active directors derived chronologically are `["Meera Joshi", "Farah Khan"]`.

---

## 5. Unresolved Questions & Explicit Assumptions

1. **Unit verification for `S1239` (FY 2023-24):** Without the original source MCA filing (AOC-4 / PDF), we cannot confirm whether `8.91 lakhs` / `0.77 lakhs` is a unit-label typo for `crores` or an actual dramatic contraction + rebound. We keep `8.91 lakhs` untouched as authoritative input.
2. **True date or identity of `S1190` (Loan repaid):** The dataset has no loan reference ID. We cannot confirm whether `S1190` is a repayment of `S1102` with a mistyped year (e.g., `2023-06-30` instead of `2019-06-30`) or a separate earlier ₹1.20 Cr loan whose registration filing is omitted. Both dates remain unmodified.
3. **Reason for missing FY 2020-21 Accounts:** Absent from the dataset — could reflect an omitted extract, unfiled return, or dataset gap. No assumption is made and no figure is interpolated.
4. **YoY profit percentage when prior-year profit ≤ 0:** For FY 2016-17 (`-₹3.10 L`) → FY 2017-18 (`+₹4.10 L`), we preserve the exact absolute change (`+₹7,20,000`) and intentionally suppress percentage change (`null`) with a rationale note, because dividing by a negative base yields a misleading percentage sign/magnitude.
5. **Partial-year convention:** FY 2016-17 is flagged as partial because incorporation (`2016-07-11`) falls after `2016-04-01`. Financial year follows the standard Indian corporate convention (`April 1` – `March 31`).
6. **Implied price per share on `S1077`:** `4,500,000 / 15,000 = ₹300/share` assumes all `15,000` shares were issued at a single uniform price with no separate fees or convertible instruments. Face value and pre-allotment share count remain unknown.
7. **Revision tie-breaker:** When multiple `Accounts` filings exist for the same FY, we choose the latest valid normalized filing date; if dates tie, an explicit `"Revised"` note takes precedence over an unannotated record, then higher filing ID sequence number.
8. **Duplicate `S1081` retention:** Both copies have identical business figures and resolve to `2019-10-29`. We prefer the ISO-formatted row (`row 7`) as canonical primary because ISO is the dataset's majority standard.
