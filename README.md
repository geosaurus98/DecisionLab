# DecisionLab

**Personal financial intelligence and decision-making laboratory.** Local-first, private, and built around one loop:

> Understand your past → make better decisions today → explore possible futures → learn from actual outcomes.

DecisionLab combines three connected tools:

| Module | What it does |
| --- | --- |
| **SpendLens** | Import bank CSVs, categorise transactions with rules, analyse cash flow, spending, recurring payments and budgets, and estimate how much you can realistically spend. |
| **ChoiceLedger** | Structure decisions: alternatives, weighted criteria (direct or by pairwise comparison), a transparent score, a cost-vs-preference chart, sensitivity to your weights, a frozen record of your reasoning, and later outcome reviews. |
| **FutureRegret** | Deterministic projections (compound growth, contributions, fees, tax, inflation) and optional Monte Carlo ranges to compare the financial consequences of alternatives, with sensitivity analysis. |

All data stays in your browser (IndexedDB). There is no server, account, analytics or tracking.

![Overview](docs/screenshots/overview.png)

## Quick start

Requires Node.js 20+ (developed on Node 22).

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL (usually http://localhost:5173). On first launch, either **Import CSV** with a statement from your bank, or **Load demo data** to explore a clearly labelled synthetic dataset (removable in one click).

### Other commands

| Command | Purpose |
| --- | --- |
| `npm test` | Unit, data-layer, component and performance tests (Vitest, 205 tests) |
| `npm run typecheck` | TypeScript strict type check |
| `npm run build` | Type check + production build into `dist/` |
| `npm run preview` | Serve the production build locally (enables offline/PWA support) |
| `npm run e2e` | End-to-end test of the full workflow plus an axe accessibility audit in headless Chromium (run `npm run build` first; `SCREENSHOTS=1` refreshes `docs/screenshots`) |

The production build is a static site: you can serve `dist/` from any static host or local file server. Routing uses URL hashes, so no server rewrites are needed. On Android, open it in Chrome and choose **Add to Home screen** to install it as an app.

## Publish on GitHub Pages

DecisionLab is a static site, so GitHub Pages can host it. Pages only serves the app's files: your transactions and decisions stay in the browser on each device, exactly as when running locally.

1. In the repository on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Merge to `main` (or run the *Deploy to GitHub Pages* workflow manually from the Actions tab). The workflow type-checks, runs the tests, builds and publishes.
3. Open `https://<your-username>.github.io/DecisionLab/`. On Android, use Chrome's **Add to Home screen** to install it; it works offline after the first visit.

Things to know:

- **Each address has its own data.** Data entered at `localhost` does not appear on the Pages site (or vice versa), and each phone or computer has its own copy. Move data with *Settings → Data & privacy → Back up / Restore*.
- **Shared origin.** Every Pages site under `<your-username>.github.io` shares one browser origin, so another Pages project of yours could read DecisionLab's stored data. Only host your own trusted code there, or give DecisionLab its own custom (sub)domain.
- **Public code.** On a free GitHub plan, Pages needs a public repository. The code contains no personal data (real statements belong in the git-ignored `private/` folder), but the repository itself will be visible.

## Using DecisionLab

1. **Import transactions** (Transactions → Import CSV). Choose the file and account, confirm the suggested column mapping (date format, signed amount or debit/credit columns, description columns), review the preview (new / duplicate / error rows), then import. Heartland Bank exports are recognised automatically (verified); ASB, ANZ, BNZ, Westpac and Kiwibank layouts are recognised too but not yet verified — see [docs/BANK_PRESETS.md](docs/BANK_PRESETS.md). If the statement has a balance column or states the balance in its summary, DecisionLab reads your balance from it and checks that the transactions add up. Every import can be undone from *Import history*. The original CSV values are kept on each transaction for auditing.
2. **Categorise.** Default rules cover common NZ merchants. Change a category in the table and, with “apply to the same merchant” ticked, DecisionLab remembers it. Manual choices are never overwritten. Manage rules (order, enable/disable, regex) under *Categorisation rules*, which also flags rules that never match, can never win, or disagree with your own choices. The **Review** tab groups uncategorised transactions by merchant so one choice categorises them all (and future ones), suggests categories from similar merchants you have already categorised, and lists likely transfers between your accounts to confirm or reject. Open a transaction to **split** it across categories, add notes, or link it to a decision; use **Add transaction** for cash.
3. **Analyse** (Spending). Budgets (start from your typical spending, see each month whether you are on pace — bills count on their due dates — review history, and optionally roll unspent money over), account balance history, net worth over time, recurring payments you can confirm, rename or re-price, monthly cash flow, spending by category, trends, period comparisons (a month vs the previous three, or any two date ranges), recurring payments and unusually large transactions, all from complete calendar months.
4. **Set your plan** (Settings). Enter account balances, an emergency reserve, savings commitment, upcoming expenses and goals (a goal can track an account's balance, and shows the monthly amount needed to reach it by its date — and whether your planned contribution is enough). A balance can be entered for any date — even an opening balance — and DecisionLab keeps it current from your transactions. The Overview then shows **money available now** (after bills due before your next pay) and **monthly discretionary capacity**, plus upcoming bills, with each line marked *Known*, *Estimated* or *Manual*.
5. **Make a decision** (Decisions → New decision). Start from a template or copy a past decision's criteria if you like, then add alternatives with upfront/ongoing costs, criteria with weights (or *Compare in pairs…* to derive them), and scores. *Compare* shows the transparent weighted score and whether the ranking is fragile. *Financial impact* projects each alternative’s effect on your savings, with opportunity cost, a sensitivity (tornado) analysis optional **Monte Carlo** ranges for uncertain returns (with optional crash risk and uncertain inflation) and a sequence-of-returns stress test. *Decide* records your choice, reasoning, predicted satisfaction and review date as an immutable snapshot.
6. **Review outcomes** when the review date arrives (shown on the Overview). Link the real payments so the actual cost is measured from your data, then record what actually happened; DecisionLab compares prediction with reality. *Insights* has a year-in-review, summarises calibration across decisions and, once you have enough reviews, which criteria actually predicted your satisfaction — always with sample sizes.
7. **Explore** freely in the *Scenario Lab* (spend vs invest, buy now vs later, savings-rate changes, recurring costs, working fewer hours). Turn a scenario into a decision with one click, or open a decision's alternatives in the Lab. Use a goal as the target to see whether it is reached in time.
8. **Reminders**: the Decisions menu shows how many reviews are due; optionally turn on a daily reminder notification (Settings → Reminders & appearance).
9. **Back up** when the Overview reminds you (one click; encrypted with AES-256-GCM by default; optionally into a folder you choose on desktop).

## Screenshots

| Spending analysis | Monte Carlo ranges | Mobile (dark) |
| --- | --- | --- |
| ![Spending](docs/screenshots/spending.png) | ![Monte Carlo](docs/screenshots/monte-carlo.png) | ![Mobile](docs/screenshots/mobile-decision-dark.png) |

All screenshots use synthetic data.

## Project documentation

- [Architecture](docs/ARCHITECTURE.md): structure, module boundaries, technology choices and their rationale
- [Data model](docs/DATA_MODEL.md): entities, storage schema and migration rules
- [Calculations](docs/CALCULATIONS.md): definitions and conventions behind every number
- [Bank CSV presets](docs/BANK_PRESETS.md): supported layouts and how to verify them
- [Privacy & security](docs/PRIVACY.md): what is stored where, limitations of browser storage, backups
- [Status](docs/STATUS.md): implemented versus planned functionality
- [Backlog](docs/BACKLOG.md): prioritised future work
- [AGENTS.md](AGENTS.md): conventions for contributors and coding agents (Codex)

## Important caveats

DecisionLab is a personal analysis tool, not financial advice. Projections are **illustrative** results of the assumptions you enter; investment returns are uncertain and not guaranteed. Preference scores reflect your own weights and are not an objective measure of what is “best”.
