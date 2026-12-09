# Atlas Research: Audit, Retail/Enterprise Architecture and Roadmap

Prepared December 9, 2026, for review before implementation. No files in the Atlas repository were changed. Tests and the build ran against a copy of the code in a scratch folder, with a throwaway local Postgres database.

Labels: **[Verified]** means I checked it in the code or by running it. **[Estimate]** is my judgment or a calculation with its assumptions given. **[Not verified]** means I could not check it from this session.

Repository audited: `tnehemi29-pixel/atlas-research` at commit `907b6a8` (September 26, 2026), the most recent of the two Atlas repositories.

---

## 1. Summary

Atlas is further along than its UI suggests. The financial core is careful work: a pure DCF engine with null-safe inputs and provenance tags, a WACC module that refuses to guess a missing cost of debt, a comps engine with peer scoring and outlier handling, XBRL normalization from SEC data, an integrity engine that audits the models, and an AI layer whose report schema cannot contain numbers. About 1,360 unit tests cover it.

The problems are around the core, not in it:

1. **The build pipeline is probably red.** In a clean environment, CI as written fails at four steps: migrations (needs `DIRECT_URL`, which CI never sets), format check (570 files differ from Prettier), tests (4 FMP tests depend on a local API key), and build (Turborepo strips `DIRECT_URL` before `next build`). I could not read GitHub Actions history from this session to confirm. **[Verified locally; CI history not verified]**
2. **AI is likely down and is open to abuse.** The default model `claude-sonnet-4-5` was retired on Anthropic's API on November 30, 2026, current models reject Atlas's forced `tool_choice`, and six AI generation routes need no login. (Details in the December 6 AI report.)
3. **Assumptions are not multi-user safe.** The analyst cost-of-debt override is stored on the shared `Company` row. Any logged-in user can change the WACC that every other user sees. No DCF model can be saved, versioned or shared.
4. **The equity bridge is incomplete.** Equity value is EV + cash − debt. Minority interest, preferred stock and leases are not handled (documented in the code). That overstates implied value for companies with material non-controlling interests or preferred equity.
5. **There is no export of any kind.** No CSV, Excel or PDF anywhere in the app.
6. **The product is one flat app.** Twelve top-level nav items, no product tier on `User`, and no notion of entitlements.

Recommendation: one codebase and one shared engine layer, with Retail and Enterprise as two products separated by an entitlement on the user and workspace, two navigation shells, and different defaults and limits. Fix reliability first (Phase A, about 2 weeks of focused work), then build Enterprise depth on the existing engines, and build Retail as a new presentation layer over the same engines and AI tools.

---

## 2. Audit

### 2.1 Baseline test results [Verified]

Run on a clean copy with Node 22, pnpm 9.9, Postgres 16.

| Step                                          | Result                               | Cause                                                                                                                                                                                                                                                |
| --------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`              | Pass                                 |                                                                                                                                                                                                                                                      |
| `prisma migrate deploy` (CI env)              | **Fail**                             | `schema.prisma` requires `DIRECT_URL`; CI and `.env.example` don't define it                                                                                                                                                                         |
| `prisma migrate deploy` with `DIRECT_URL` set | Pass, 21 migrations                  |                                                                                                                                                                                                                                                      |
| `pnpm typecheck`                              | Pass                                 |                                                                                                                                                                                                                                                      |
| `pnpm lint`                                   | Pass                                 |                                                                                                                                                                                                                                                      |
| `pnpm format:check`                           | **Fail**, 570 files                  | Code is formatted wider than `.prettierrc.json`'s `printWidth: 100`                                                                                                                                                                                  |
| `pnpm test`                                   | **1,358 pass, 5 fail** (164 files)   | 4 FMP tests fail without `FMP_API_KEY` in the environment (they stub `fetch` but not the key). 1 DB-guard test hardcodes `localhost:5432`; it failed here only because my database ran on another port, so it is an environment artifact, not a bug. |
| `pnpm build` (through Turborepo)              | **Fail**                             | Turbo 2 strict env mode drops `DIRECT_URL`; `turbo.json` lists it under `test` only                                                                                                                                                                  |
| `next build` run directly                     | Pass, 175 routes (52 pages, 123 API) | Shared first-load JS 87.4 kB                                                                                                                                                                                                                         |

Where tests are: services 56 files, AI 18, valuation 14, integrity 12, SEC 7, comps 7, app 6, components 4 (of 148 component files), XBRL 2. XBRL normalization, where every number in Atlas starts, has two test files and two fixtures (Apple-shaped, JPMorgan-shaped). UI has almost no tests and there are no end-to-end tests.

### 2.2 What works well [Verified]

- **DCF engine** (`lib/valuation/`): historicals, forecast, unlevered FCF, discounting, terminal value by perpetuity and exit multiple, equity bridge, Bear/Base/Bull scenarios, sensitivity grid, input validation, `Tagged<T>` provenance. Every step returns null instead of assuming zero.
- **WACC and cost of debt**: CAPM cost of equity; cost of debt from interest expense / total debt, or an analyst override with a recorded source; null when debt exists and its cost is unknown.
- **Comps** (`lib/comps/`): peer scoring (industry, size, growth), multiples with N/M handling, outlier detection, statistics, implied valuation, historical multiples.
- **Financial statements**: XBRL company facts normalized into income statement, balance sheet and cash flow, with raw facts kept, period-calendar logic, validation and refresh logs. UI has statement tabs, key metrics, period controls and source footnotes.
- **SEC filings**: Item-level section extraction for 10-K, 10-Q and 8-K, cleaning, stored sections, AI analysis and comparison.
- **Earnings**: transcripts, guidance tracking, tone, analyst Q&A, earnings-vs-filing comparison.
- **Integrity engine**: DCF and comps audits, reconciliation, freshness, source hierarchy, claim validation, contradictions. Unusual in this market and a real differentiator.
- **Research workflow**: investment cases (assumptions, evidence, risks, catalysts, invalidation criteria, versions, reviews), memos, workspaces with projects, notes, tasks, meetings and committee reviews, audit log, research feed, alerts, backtest of research signals.
- **Methodology pages** for valuation, comps, filings, earnings, report, portfolio, backtest and workspace. These are the start of Retail education content and Enterprise auditability.

### 2.3 Incomplete [Verified]

| Area              | Gap                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equity bridge     | No minority interest, preferred stock, leases, equity investments; no treasury-stock dilution of options                                                             |
| DCF               | No saved models, no versions, no per-user or per-workspace assumption sets; end-of-year discounting only (mid-year convention deliberately left out); no stub period |
| Sector fit        | DCF and comps treat banks, insurers and REITs like industrials; no warning that FCF-based DCF doesn't fit a bank                                                     |
| Data              | Annual and quarterly statements only; no segments, no consensus estimates, no ownership or insider data                                                              |
| Exports           | None                                                                                                                                                                 |
| Charts            | Recharts used in 3 component files only                                                                                                                              |
| Retail/Enterprise | No product tier, entitlement or plan field; navigation is the same for everyone                                                                                      |
| AI                | One provider, retired default model, no tool calling over Atlas data, no streaming, no usage ledger                                                                  |

### 2.4 Unreliable or risky [Verified unless marked]

1. **CI cannot pass in a clean environment** (section 2.1).
2. **Shared cost-of-debt override.** `Company.costOfDebtOverride` is global. `PUT /api/v1/companies/[ticker]/valuation/cost-of-debt` needs only a login, so one user's assumption silently changes another's WACC. There is an audit log model, but this assumption should be scoped, not just logged.
3. **Public AI routes.** `filings/[id]/analysis`, `filings/[id]/compare`, `earnings/[id]/analysis`, `earnings/[id]/compare`, `earnings/[id]/compare-filing` and `companies/[ticker]/reports` accept POST without login. Limits are in-memory per server instance.
4. **Retired AI model** and forced `tool_choice` (see the December 6 report).
5. **Filing citation excerpts are not checked on the server** against the cited section text.
6. **Caching is per instance.** `ttlCache.ts` and `rateLimit.ts` say so in their own comments. On serverless, cache hit rates and rate limits are much weaker than they look.
7. **Comps fan-out.** A comps page loads the target plus up to 20 candidates, each needing an FMP overview and SEC financials (refreshed after 24 hours). On FMP's free plan this can use a large share of a daily call allowance in a few page views. **[Estimate; current FMP free-plan limits not verified]**
8. **Data from a single free market-data source.** Prices, peers and overviews depend on FMP; there is no fallback and no visible "price as of" warning everywhere a price feeds a valuation. **[Partly verified: a stale-data warning exists on some views]**

### 2.5 Technical debt

- Formatting drift across 570 files; fixing it is one mechanical commit, best done alone so it doesn't bury real changes in review.
- Environment configuration spread over `schema.prisma`, `turbo.json`, CI and `.env.example` without one source of truth.
- Two GitHub repositories, one public and newer, one private and older. Pick one and archive the other.
- Two Prisma clients (pooled `db` and `dbDirect`) are reasonable for Neon, but they make env setup fragile, as the CI break shows.
- Test files that read real environment variables (FMP) instead of stubbing them.
- No shared design system: 148 component files, little reuse of chart and table primitives beyond `StatementTable`.

### 2.6 Duplicated functionality [Verified at the module level]

- Several DCF entry points (`quickValuation`, point-in-time valuation in backtests, the report's research context, `DcfWorkspace`) assemble assumptions separately. The `Company` schema comment says some read the cost-of-debt override and some do not, so the "same" company can show different DCF results on different pages. One `getValuationInputs(company, scope)` function should feed them all.
- `rateLimit.ts` and `ttlCache.ts` both hold per-instance state that should move to one shared store.

### 2.7 What not to change

The engines, the XBRL normalization, the provenance pattern, the integrity engine, the AI no-numbers schemas and source registry, and the investment-case model all work and are tested. Nothing below replaces them; the plan wraps, scopes and exposes them.

---

## 3. Product architecture

### 3.1 One platform, two products

```
                 Atlas Retail                       Atlas Enterprise
        (simple shell, guided flows)      (dense shell, full controls, exports)
                       \                               /
                        \                             /
               Entitlements layer: product tier, plan limits, feature flags
                                      |
        Shared services: company data, statements, filings, earnings, prices,
        DCF/WACC/comps engines, integrity engine, AI gateway + Atlas tools,
        usage ledger, audit log, auth
                                      |
                    Postgres (Neon) · SEC EDGAR · FMP · LLM providers
```

Decisions:

1. **Same codebase and deployment.** Two Next.js route groups, `app/(retail)/` and `app/(enterprise)/`, each with its own layout and navigation. Company data APIs stay shared. A separate app or repo would double maintenance for no analytical gain. **[Recommendation]**
2. **Entitlement, not theme.** Add `product: RETAIL | ENTERPRISE` to `Workspace` (Enterprise is sold to teams) and a personal default on `User`. A small `entitlements.ts` maps product to features and limits, checked on the server in route handlers, not only hidden in the UI.
3. **Same numbers in both products.** Retail never runs a simpler or different DCF. It runs the same engine with default assumptions and shows fewer controls. A Retail user who upgrades sees the identical model with more of it exposed.
4. **Assumptions get a scope.** Introduce a `ValuationModel` (owner user or workspace, company, assumption set, version, notes, sources). The Retail default model is read-only Atlas defaults plus personal tweaks. Enterprise models are workspace-scoped, versioned, reviewable and auditable. The global cost-of-debt override migrates into a workspace model.

### 3.2 Atlas Retail

For individual investors who want to understand a company and decide whether its price makes sense, without learning finance first.

| Area                 | Retail design                                                                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation           | Five items: Home, Search, Watchlist, Portfolio, Learn. Company pages have four tabs: Overview, Financials, Valuation, News & Filings                                                                                                  |
| Company overview     | One-screen summary: what the business does, growth, profitability, balance-sheet strength, valuation versus peers and history, top risks. Each metric with a plain-language label and a "what this means" popover                     |
| Financial statements | Simplified statements (about 10 lines each) with trend charts; full statements one click away; definitions inline                                                                                                                     |
| Valuation            | DCF result as a range (Bear/Base/Bull), "what you have to believe" view of the 3 assumptions that move value most, sliders that rerun the real engine, and a clear note when DCF fits the company poorly (banks, REITs, negative FCF) |
| Comps                | 5 peers chosen by the existing scorer, 3 multiples, a chart of where the company sits                                                                                                                                                 |
| AI                   | "Explain this" on any number or chart, company Q&A with sourced answers, plain-English filing and earnings summaries                                                                                                                  |
| Learning             | Methodology pages rewritten as short lessons, linked from the place a concept appears                                                                                                                                                 |
| Limits               | Lower AI quotas, smaller models, no exports beyond a simple PDF summary later, no team features                                                                                                                                       |

Retail regulatory line: Atlas can publish general, impersonal research and education. Personalized recommendations ("you should buy X given your portfolio") likely bring investment-adviser rules into play. Keep Retail impersonal and get legal advice before adding anything personalized. **[Not legal advice]**

### 3.3 Atlas Enterprise

For analysts, PMs and small investment teams who need to build, defend and share a view.

| Area             | Enterprise design                                                                                                                                                                                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation       | Current full app, regrouped into Research (company, filings, earnings), Models (valuation models, comps sets), Workflow (cases, workspace, committee, tasks), Monitoring (feed, alerts, integrity), Admin                                                                                                       |
| Valuation models | Saved, versioned, workspace-scoped DCF models; full assumption control per forecast year; complete equity bridge (minority interest, preferred, leases, investments, option dilution); mid-year convention as an option with the default unchanged; two-way sensitivity on any pair of inputs; scenario manager |
| Comps            | Saved comp sets, custom peer lists with reasons recorded, more multiples, historical percentile bands, LTM and NTM where data exists                                                                                                                                                                            |
| Statements       | Full statements with raw XBRL tag drill-down, restatement detection, custom ratios, quarterly and LTM views                                                                                                                                                                                                     |
| Auditability     | Every number links to its source (filing, XBRL tag, FMP field, analyst override with author and date); model change history; integrity checks on every saved model                                                                                                                                              |
| Exports          | Excel with live formulas for the DCF and comps, CSV for statements, PDF reports and memos with sources                                                                                                                                                                                                          |
| AI               | Agentic Q&A over Atlas tools with per-claim citations and a verify panel; filing-change briefs; earnings briefs; DCF and comps discrepancy explanations; committee memo drafting                                                                                                                                |
| Admin            | Members and roles (exist), product entitlement, AI usage and spend per workspace, audit export                                                                                                                                                                                                                  |

### 3.4 Feature split

| Capability                                  | Retail                                          | Enterprise                                                 |
| ------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------- |
| Company data, statements, filings, earnings | Yes, simplified views                           | Yes, full and drill-down                                   |
| DCF engine                                  | Same engine, default assumptions, 3 sliders     | Same engine, full control, saved versions                  |
| Equity bridge detail                        | Summary                                         | Full line items                                            |
| Sensitivity                                 | One preset grid                                 | Any two inputs                                             |
| Comps                                       | Auto peers, 3 multiples                         | Custom sets, all multiples, history                        |
| Integrity engine                            | Plain "confidence" badge                        | Full issues and audits                                     |
| AI                                          | Explain, Q&A, summaries; small model; low quota | Agentic Q&A, briefs, memo drafts; larger model; high quota |
| Investment cases, workspace, committee      | No (maybe a personal "thesis note" later)       | Yes                                                        |
| Exports                                     | None at first                                   | Excel, CSV, PDF                                            |
| Backtest, research feed, alerts             | Simple alerts                                   | Full                                                       |

---

## 4. AI integration

Full provider research is in the December 6 report (`/tmp/claude-0/s/666661548143/scratchpad/Atlas-AI-Research-Report.md`). The parts that affect this plan:

- **Design.** Keep the existing pattern: AI reads and explains, Atlas computes. Add read-only tools over existing services (`getFinancials`, `runDcf`, `getWacc`, `runComps`, `searchFilingSections`, `getEarningsGuidance`, `getIntegrityIssues`, user-scoped portfolio and case tools with ownership checks).
- **Four kinds of content, shown differently.** Sourced fact (from a filing or provider, with a link), calculated value (from an Atlas engine, with its inputs), assumption (Atlas default or user-set, with who set it), and AI interpretation (labeled as such, with citations). The answer schema keeps facts in structured fields rendered by Atlas; free text is interpretation.
- **Checks.** Existing schema validation and source-ID filtering, plus a numeric check (every number in AI text must match a tool result or user input) and an excerpt check (quoted text must appear in the cited section). Uncertainty is a required field, and "insufficient data" is an allowed answer.
- **Providers.** Anthropic as primary (Sonnet 5.5 for Enterprise, Haiku 5.5 for Retail), one paid fallback provider, behind Atlas's own small gateway. No free tiers or resellers in production.
- **Cost.** About $0.02 per blended task; about $215 per 10,000 tasks a month before caching. Latency target: first token under 2 seconds with streaming, full Q&A answer under 15 seconds at p95. **[Estimate]**
- **Privacy.** Public filing text can go to any contracted provider. User questions, portfolios, theses and workspace notes go only to providers with no-training, no-retention or contracted terms.

---

## 5. Differentiation

I did not re-verify competitors' current features or prices for this document. The positioning below is from general knowledge of the market and should be checked before it is used externally. **[Not verified]**

The market splits roughly into: retail data and screening sites (good data, little modeling), retail "story" products (simple visuals, opaque models), professional terminals (deep data, expensive, little explanation), and AI research assistants (fast answers, weak on showing their work).

Where Atlas can be different, based on what it already has:

| Opportunity                                                                                                                       | Why Atlas can do it                                | Value                    | Feasibility | Data       | Complexity |
| --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------ | ----------- | ---------- | ---------- |
| **Show-your-work valuation.** Every number traceable to a filing, tag or named assumption, for Retail and Enterprise              | Provenance tags and source hierarchy already exist | High                     | High        | SEC (free) | M          |
| **Model integrity checks.** Automatic audit of a user's own DCF and comps ("terminal value is 85% of EV", "WACC below risk-free") | Integrity engine already exists                    | High, rare in the market | High        | Internal   | S–M        |
| **"What you have to believe."** Reverse DCF: the growth and margins implied by today's price, compared with history               | Engine supports it with a solver on top            | High for Retail          | High        | Existing   | M          |
| **AI that refuses to invent numbers**, with a verify panel per claim                                                              | No-numbers schemas, source registry, tool design   | High trust value         | Medium      | Existing   | M–L        |
| **Filing change intelligence.** What changed in risk factors, MD&A and accounting since last filing, with links                   | Section extraction and comparison exist            | High for both            | High        | SEC        | M          |
| **Thesis tracking with invalidation criteria** that alert when a filing or price breaks them                                      | Investment cases with invalidation criteria exist  | High for Enterprise      | Medium      | Existing   | M          |
| **Retail learning in context.** Lessons attached to the user's own company, not a separate course                                 | Methodology pages exist                            | Medium–high              | High        | None       | S–M        |

Things not worth chasing now: real-time quotes and news (expensive data, no edge), social features, broad screeners (others do it well with better data), and alternative data.

---

## 6. Implementation roadmap

Complexity: S = up to 3 days, M = 1–2 weeks, L = 3+ weeks, for one experienced developer. **[Estimate]** Each item lists what it does, product, why, how, dependencies, complexity, acceptance criteria and tests.

### 6.1 Critical infrastructure and reliability

**A1. Make CI pass in a clean environment**

- Does: CI goes green from a fresh clone. Product: both.
- Why: no change can be trusted until CI runs.
- How: add `DIRECT_URL` to CI and `.env.example`; add `DATABASE_URL`, `DIRECT_URL`, `SEC_USER_AGENT` to `turbo.json` `build` env; stub `FMP_API_KEY` in `fmp.test.ts`; make the DB-guard test read its URL from env; apply Prettier in one separate commit.
- Depends on: nothing. Complexity: S.
- Accept: a fresh clone passes install, migrate, lint, typecheck, format, test and build with only the CI env vars.
- Tests: run the CI workflow; add a check that `.env.example` lists every variable the schema and code read.

**A2. Restore AI and close the cost hole**

- Does: moves to a current model and puts AI behind login. Product: both.
- Why: AI features are probably failing now and can be abused.
- How: current model ID; `tool_choice: auto` with `strict: true` or structured outputs; `requireUser()` on the six public AI routes; shared rate limit (Postgres table or hosted Redis); provider spend cap.
- Depends on: A1. Complexity: S–M.
- Accept: one successful live call per AI feature in staging; unauthenticated POST returns 401; limit holds across two instances.
- Tests: route auth tests; adapter tests on the new request shape; limiter tests.

**A3. Scope valuation assumptions (`ValuationModel`)**

- Does: assumptions belong to a user or workspace, with versions. Product: both (foundation for Enterprise).
- Why: today one user can change every user's WACC.
- How: new model and migration; move `Company.costOfDebtOverride` into a workspace or user model (migrate existing values with their source, owner unknown flagged); one `getValuationInputs(company, scope)` used by every DCF entry point.
- Depends on: A1. Complexity: M.
- Accept: two users with different overrides see different WACCs; every DCF caller gives the same result for the same scope; existing overrides preserved.
- Tests: engine parity tests across all DCF entry points; permission tests; migration test on a copy of data.

**A4. Complete the equity bridge**

- Does: subtracts minority interest, preferred stock and (optionally) lease liabilities; adds equity investments; option dilution where data exists. Product: both.
- Why: implied values are overstated for some companies today.
- How: add the XBRL concepts to `conceptMap.ts` and statements; extend `bridge.ts` with each item tagged and null-safe; show the full bridge in Enterprise and a summary in Retail.
- Depends on: A1. Complexity: M.
- Accept: hand-checked results on 5 companies with material NCI or preferred stock match a worked spreadsheet within rounding; missing items shown as "not reported", never as zero.
- Tests: unit tests per bridge item; XBRL fixtures for those companies.

**A5. XBRL coverage and fixtures**

- Does: broadens normalization tests. Product: both.
- Why: every number starts here and it has 2 test files.
- How: fixtures for a bank, insurer, REIT, a restatement, a company with fiscal year ending off-calendar, a recent IPO; reconcile statements (assets = liabilities + equity, cash flow ties to cash).
- Depends on: nothing. Complexity: M.
- Accept: 10+ fixtures, reconciliation failures surface as integrity issues.
- Tests: the fixtures themselves.

**A6. Data access and caching**

- Does: shared cache and a budget for FMP calls. Product: both.
- Why: comps pages can burn the FMP allowance; per-instance cache misses on serverless.
- How: move `ttlCache` and the limiter to one shared store; cache valuation metrics per company per day; batch comps fetches; log provider call counts.
- Depends on: A2's shared store. Complexity: M.
- Accept: second comps load for the same company makes no FMP calls; daily FMP calls tracked.
- Tests: service tests with call counters.

**A7. Sector fit warnings**

- Does: flags DCF/comps outputs that don't suit the company type. Product: both.
- Why: an FCF DCF of a bank is misleading even if computed correctly.
- How: rules on SIC/industry (banks, insurers, REITs, negative FCF, very short history) feed an integrity issue and a banner.
- Depends on: A5. Complexity: S.
- Accept: warnings appear on JPMorgan and a REIT fixture, not on Apple.
- Tests: rule unit tests.

### 6.2 Retail product

**R1. Entitlements and Retail shell**

- Does: product tier, route groups, Retail navigation. Product: Retail (foundation for both).
- How: `product` on `Workspace` and `User`; `entitlements.ts`; server checks; `(retail)` layout with five nav items.
- Depends on: A1. Complexity: M.
- Accept: a Retail user cannot reach Enterprise-only APIs (403); both shells render the same company data.
- Tests: entitlement unit tests; route permission tests.

**R2. Retail company overview**

- Does: one-screen summary with plain-language metrics. Depends on: R1. Complexity: M.
- Accept: every metric has a definition and a source link; values match the Enterprise view exactly.
- Tests: component tests; value parity test between shells.

**R3. Retail valuation: range, "what you have to believe", sliders**

- Does: Bear/Base/Bull range, reverse DCF of today's price, 3 sliders rerunning the real engine. Depends on: A3, A4, A7. Complexity: M–L.
- Accept: slider results equal `runDcf` with the same inputs; reverse DCF solves to within 0.1% of current price; fit warnings shown.
- Tests: solver unit tests; parity tests.

**R4. Simplified statements and charts**

- Does: condensed statements, trend charts, full view one click away. Depends on: R1. Complexity: M.
- Accept: condensed lines sum to reported totals or show the difference.
- Tests: aggregation tests.

**R5. Learn in context**

- Does: methodology pages rewritten as short lessons linked from each concept. Depends on: R1. Complexity: S–M.
- Accept: every Retail metric links to a lesson; lessons reviewed for accuracy.
- Tests: link checks.

### 6.3 Enterprise product

**E1. Saved, versioned DCF models**

- Does: create, save, version, compare and share models in a workspace. Depends on: A3. Complexity: L.
- Accept: version history with author and diff; restoring a version reproduces its output exactly; integrity audit runs on save.
- Tests: service tests, version diff tests, permission tests.

**E2. Advanced DCF controls**

- Does: per-year assumptions, mid-year option, stub period, two-way sensitivity on any inputs, scenario manager. Depends on: E1, A4. Complexity: L.
- Accept: each option matches a hand-built spreadsheet on 3 companies; defaults unchanged for existing users.
- Tests: engine unit tests per option.

**E3. Exports**

- Does: Excel (live formulas) for DCF and comps, CSV for statements, PDF for reports and memos. Depends on: E1. Complexity: M–L.
- Accept: exported Excel recalculates to the same implied price as Atlas; every exported number carries its source.
- Tests: round-trip test comparing Excel recalculation to engine output.

**E4. Saved comp sets and deeper comps**

- Does: custom peer sets with reasons, more multiples, historical percentile bands. Depends on: A6. Complexity: M.
- Accept: saved set reloads identically; changes logged.
- Tests: service and engine tests.

**E5. Source drill-down and model audit trail**

- Does: click any number to see filing, XBRL tag, period and any override. Depends on: A3. Complexity: M.
- Accept: 100% of statement and valuation numbers have a drill-down target or an explicit "derived from" chain.
- Tests: coverage test over a fixture company.

**E6. Workspace admin and usage**

- Does: product tier, AI usage and spend per workspace, audit export. Depends on: R1, AI2. Complexity: M.
- Accept: admin sees per-member usage; export includes model changes and AI calls.
- Tests: permission and export tests.

### 6.4 AI integration

**AI1. Provider gateway and prompt versioning**

- Does: provider-neutral interface, fallback, task policy per product, prompt version stored with outputs. Depends on: A2. Complexity: M.
- Accept: switching provider is a config change; forced 429 triggers fallback; every output records model and prompt version.
- Tests: adapter contract tests with recorded fixtures.

**AI2. Usage ledger and quotas**

- Does: per-user and per-workspace token and cost tracking with limits by product. Depends on: AI1, R1. Complexity: M.
- Accept: quota exceeded returns a clear message; ledger totals match provider usage within 2%.
- Tests: ledger unit tests; quota tests.

**AI3. Atlas tools and grounded Q&A**

- Does: read-only tools, facts-vs-interpretation answer format, numeric and excerpt checks, streaming. Enterprise first, Retail variant after. Depends on: AI1, A3. Complexity: L.
- Accept: on the benchmark set, 0 unsupported numbers shown to users, 100% of cited excerpts found in source, refusal of buy/sell questions.
- Tests: benchmark harness (about 80 cases, 10 companies) in the repo, run on every prompt or model change.

**AI4. Explain-this (Retail) and briefs (Enterprise)**

- Does: explanations of any metric or chart; filing-change and earnings briefs. Depends on: AI3. Complexity: M.
- Accept: every explanation uses only tool data; briefs link each point to a section.
- Tests: benchmark cases per feature.

### 6.5 UI/UX

**U1. Shared design system**

- Does: one set of table, chart, metric, provenance-badge and empty-state components. Product: both. Complexity: M.
- Accept: Retail and Enterprise use the same primitives; visual regression baseline captured.
- Tests: component tests; screenshot tests on key pages.

**U2. Enterprise navigation regrouping**

- Does: 12 flat items into 5 groups. Depends on: R1. Complexity: S.
- Accept: every existing page reachable within two clicks.

**U3. States and freshness everywhere**

- Does: consistent loading, empty, error and "data as of" states. Complexity: S–M.
- Accept: every valuation view shows price and filing dates.

**U4. End-to-end tests for core flows**

- Does: Playwright tests for search → company → valuation → AI answer, in both products. Complexity: M.
- Accept: run in CI against seeded data.

### 6.6 Longer term

- Reverse-DCF screener ("companies whose price implies growth below their 5-year average"). Needs A6 and a stored metrics table.
- Thesis monitoring: alerts when a filing or price crosses an invalidation criterion. Builds on investment cases.
- Segment data and KPI extraction from filings (AI-assisted, human-verified).
- Postgres full-text, then pgvector, retrieval over filings.
- Licensed data (consensus estimates, ownership) once Enterprise revenue justifies it.
- Async job queue and batch AI for overnight coverage refreshes.

---

## 7. Execution plan

```
GOAL:        Retail and Enterprise beta on one platform, with CI green, AI restored,
             scoped assumptions, and the first features of each product live.
             Test: both shells deployed to staging; acceptance criteria of A1–A4,
             R1–R3, E1, AI1–AI3 met.
HOURS:       about 20–26 developer-weeks for phases A–C below [Estimate].
             Your available hours per week are unknown; at 10 hours a week this is
             roughly a year, at 40 hours about 5–6 months. Tell me the real number.
WORKSTREAMS
  1. Reliability      A1 -> A2 -> A3 -> A4 -> A5/A6/A7
  2. AI               AI1 -> AI2 -> AI3 -> AI4
  3. Enterprise       E1 -> E2 -> E5 -> E3 -> E4 -> E6
  4. Retail           R1 -> R2 -> R3 -> R4 -> R5
  5. UI/UX            U1 (alongside R1) -> U2 -> U3 -> U4
CRITICAL PATH:  A1 -> A3 -> E1 -> E2 (Enterprise) and A1 -> R1 -> R3 (Retail)
PHASES:   A (weeks 1–3): A1, A2, A3, A7
          B (weeks 4–10): A4, A5, A6, R1, U1, AI1, AI2, E1
          C (weeks 11–20): R2, R3, E2, E5, AI3, U2, U3
          D (later): R4, R5, E3, E4, E6, AI4, U4, long-term items
NEXT ACTIONS:
  1. Approve or change the product split in section 3 (decision needed).
  2. A1: fix env config and FMP test stubs; Prettier commit separately.
  3. A2: move to a current Claude model and add login to the six AI routes.
  4. Write the ValuationModel schema for A3 for review before migrating.
WAITING ON:     you: product split, hours per week, which GitHub repo is canonical,
                whether Enterprise is sold per workspace.
RISKS:
  - CI history unknown -> confirm on GitHub before A1 so no other failures hide.
  - Equity bridge change moves published valuations -> release note and before/after
    table for affected companies.
  - FMP free-plan limits block comps at scale -> A6 first, then decide on a paid plan.
  - Retail drifts into personalized advice -> legal review before any personalized feature.
```

### Decisions needed before implementation

1. Same codebase with route groups (recommended) or separate apps?
2. Is Enterprise sold per workspace (recommended) or per user?
3. Is `tnehemi29-pixel/atlas-research` canonical, and can the private repo be archived?
4. Retail at launch: free, paid, or both?
5. How many hours a week go into Atlas? The phase dates depend on it.
