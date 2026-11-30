# Architecture

DecisionLab is a **browser-only, local-first single-page application**. There is no backend. All computation runs in pure TypeScript modules in the browser, and all data lives in the browser's IndexedDB.

## System overview

```mermaid
flowchart LR
  subgraph Browser
    UI[React pages<br/>src/features] --> Hooks[Data hooks<br/>src/hooks]
    Hooks -->|live queries| Data[(IndexedDB via Dexie<br/>src/data)]
    Hooks --> Engine[Pure calculation engines<br/>src/engine]
    UI -->|mutations| Repo[Repositories & import pipeline<br/>src/data]
    Repo --> Engine
    Repo --> Data
    SW[Service worker<br/>offline app shell]
    WW[Web Worker<br/>Monte Carlo] --> Engine
    Hooks -->|post assumptions| WW
  end
  CSV[Bank CSV file] -->|File API, never uploaded| Repo
  Repo -->|JSON / AES-GCM backup| File[Backup file]
```

## Layers

| Layer | Folder | Responsibility | May import |
| --- | --- | --- | --- |
| Domain | `src/domain` | Entity types, integer-cent money, ISO dates, ids | nothing |
| Engines | `src/engine` | Pure, deterministic calculations | domain |
| Data | `src/data` | Dexie schema, repositories, import pipeline, decision snapshots, backup/encryption, demo dataset | domain, engine |
| Hooks | `src/hooks` | Reactive queries (`useLiveQuery`) + memoised engine results; `useMonteCarlo` runs simulations in a Web Worker | data, engine |
| Workers | `src/workers` | Off-main-thread computation (Monte Carlo) | engine |
| UI | `src/ui` | Accessible primitives, chart conventions, theme, toasts | domain |
| Features | `src/features/*` | Pages: overview, transactions, spending, decisions, scenarios, insights, settings | all of the above |

Engines never touch React, IndexedDB or the clock (`today` is passed in), which is why ~85% of the logic is covered by fast unit tests.

## How the three modules connect

```mermaid
flowchart TD
  T[Transactions<br/>imported, categorised] --> CF[Cash-flow summaries]
  ST[Statement balance column] -->|closing balance, known| FX
  ST -->|reconciliation gaps| T
  T --> RC[Recurring detection<br/>+ your edits]
  RC -->|bills before next pay| FX
  RC -->|bills on due dates| B
  CF --> FX[Flexibility estimate<br/>available now · monthly capacity]
  RC --> FX
  P[Profile, balances, goals<br/>manual inputs] --> FX
  B[Category budgets] --> FX
  B -->|pace vs actual| CF
  FX -->|prefills starting balance &<br/>savings in new decisions| D[Decision]
  FX -->|share of available funds| D
  D --> S[MCDA score + weight sensitivity<br/>direct or AHP pairwise weights]
  SL[Scenario Lab set] <-->|convert| D
  G[Goal] -->|target + date| PR
  D --> PR[Projection per option<br/>option costs → scenario flows]
  PR --> TS[Tornado sensitivity]
  PR --> MC[Monte Carlo ranges<br/>same month step]
  MC --> SN
  S --> SN[Snapshot at choice time<br/>immutable]
  PR --> SN
  FX --> SN
  T -->|linked payments| RV
  SN --> RV[Outcome review]
  RV --> IN[Insights: calibration with sample sizes]
```

Key shared interfaces:

- **`optionToVariant(option)`** (engine/projection) turns a decision alternative's upfront and monthly costs into scenario cash flows, so decisions and the Scenario Lab use one projection engine.
- **`estimateFlexibility(...)`** (engine/flexibility) is used by the Overview, decision financial tab and snapshot.
- **`variantToOption` / `scenarioFromDecision`** convert between Scenario Lab variants and decision alternatives without changing projections (tested).
- **`DecisionSnapshot`** freezes options, criteria, scores, ranking, assumptions, projected financials, available funds and predictions when a choice is recorded.

## Technology choices

| Choice | Why | Alternatives considered |
| --- | --- | --- |
| **React 19 + TypeScript (strict) + Vite** | Familiar, fast, typed; Vite gives instant dev server and static builds | — |
| **Tailwind CSS v4** with semantic CSS-variable tokens | Consistent light/dark theming from one token set | CSS modules |
| **In-house UI primitives** (native `<dialog>`, `<select>`, radio groups) | Accessibility for free, no large dependency | Radix/shadcn: good, but adds many packages for a small app |
| **Recharts** | Declarative, adequate for bar/line charts; every chart also has a table view | ECharts (heavier), D3 (more code) |
| **Dexie (IndexedDB)** + `dexie-react-hooks` | Versioned schema, transactions, live queries | localStorage (too small, synchronous), SQLite-WASM (heavier; consider for a desktop version) |
| **PapaParse** | Robust CSV parsing (quotes, embedded commas, BOMs) | Hand-written parser (error-prone) |
| **zod** | Validates backups before restoring | Manual checks |
| **Web Crypto** | AES-256-GCM + PBKDF2 for encrypted backups with no dependency | libsodium (extra dependency) |
| **Hash router** | Works on any static host or folder without rewrites | Browser history routing |
| **Hand-written service worker** | Offline app in ~60 lines; a tiny build plugin injects the list of built assets so everything is precached on install (offline from the first visit) and each build gets its own cache | vite-plugin-pwa/Workbox (heavier) |
| **GitHub Pages via Actions** | Free static hosting; relative paths and hash routing work under `/DecisionLab/` without rewrites | Netlify/Cloudflare Pages (also fine) |
| **No Python backend** | Every MVP requirement (incl. future Monte Carlo) runs comfortably in the browser; a backend would add hosting, auth and privacy surface | FastAPI + NumPy: reconsider only for heavy analytics |

Runtime dependencies: react, react-dom, react-router-dom, dexie, dexie-react-hooks, recharts, papaparse, zod.

Development-only dependencies beyond the build tools: vitest, fake-indexeddb (data-layer tests), @testing-library/react + jsdom (component tests), playwright (end-to-end), axe-core (automated accessibility audit). None ship to the browser.

## Key design decisions

1. **Integer cents for ledger money.** All persisted and summed amounts are safe integers. Projection models compute in fractional cents and round only at outputs.
2. **Calendar dates as strings.** Bank dates are local calendar dates; storing them as `YYYY-MM-DD` avoids time-zone shifts across month boundaries.
3. **Category kind drives accounting.** `income`, `expense`, `transfer`, `savings`. Transfers and savings contributions never count as spending, preventing double counting.
4. **Categorisation precedence:** manual > learned merchant memory > ordered rules > uncategorised. Manual choices are never overwritten.
5. **Duplicate detection with occurrence indices** so overlapping statements import only new rows while genuine identical purchases are kept.
6. **Money is not silently mixed into preference scores.** The weighted score covers subjective/measured criteria; costs and projections are shown side by side, with a Pareto (“efficient/dominated”) indicator.
7. **Immutable decision snapshots.** Decisions store their own copy of assumptions; recording a choice freezes a snapshot. Reopening moves it to `snapshotHistory`.
8. **Provenance everywhere.** Values are tagged *Known* (computed from data), *Estimated* (inferred) or *Manual* (entered).
9. **One month-step function** (`stepMonth`) shared by the deterministic and Monte Carlo engines, so both apply identical timing, fee and tax conventions; Monte Carlo with zero volatility reproduces the deterministic projection exactly (tested).
10. **Split-aware analytics**: category analytics run on analysis lines (split parts or whole transactions), never directly on transactions.
11. **Route-based code splitting** per page keeps the initial bundle small; charts load with the pages that use them.

## Technical risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Browser storage eviction or the user clearing site data | `navigator.storage.persist()` requested; status shown in Settings; backup/restore with encryption |
| Bank CSV variety | Configurable mapping, header-row detection, multiple date formats, debit/credit or signed amounts, saved mapping profiles; per-row errors instead of failing the import |
| Recurring detection false positives | Confidence score, “possibly ended” flag, dismiss/restore, manual override of obligations |
| Users reading projections as forecasts | “Illustrative” labelling, nominal vs real toggle, sensitivity analysis, Monte Carlo caveats (independent returns, precision ≠ accuracy), assumptions stored with each decision |
| Spurious insights from little data | Sample sizes on every insight; pattern wording only at n ≥ 5 |
| Schema evolution | Versioned Dexie schema, backup versioning with `migrateBackup`, data-layer tests |

## Testing strategy

- **Unit tests** (`src/**/__tests__`): money/date parsing, CSV mapping, dedupe, categorisation, cash flow, recurring detection, flexibility, scoring and weight sensitivity, projection (checked against closed-form annuity formulas), sensitivity, Monte Carlo (zero-volatility equivalence, seed reproducibility, mean convergence, percentile ordering, common random numbers), splits, decision links, anomalies, calibration.
- **Data-layer tests** with `fake-indexeddb`: import/undo/re-import, memory-based corrections, rule reordering, snapshot immutability, backup round trip, v1 → v2 backup migration, invalid backups, encryption, demo data, manual entry dedupe, splits, decision links.
- **Component tests** (`src/test/components`, jsdom + Testing Library): money input, segmented control, pairwise-weights dialog, and the import wizard end to end against an in-memory database.
- **Accessibility**: the end-to-end run injects axe-core and audits every page with demo data in light and dark themes (WCAG 2.1 A/AA + best practice); any violation fails the run.
- **End-to-end** (`scripts/e2e-vertical-slice.mjs`, Playwright): the full import → analyse → decide (incl. Monte Carlo) → manual entry and splits → link actual payments → review workflow in Chromium (23 steps, including bank-preset detection, statement balances, recurring edits and the accessibility audit).
