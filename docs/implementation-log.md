# Implementation log: Retail and Enterprise beta

A running record of what changed, how it was checked, and what is still open. Newest phase first. "Done" means implemented and covered by tests that pass; anything only partly done says so.

Branch: `claude/retail-enterprise-beta`. Local only so far: pushing from the build session was not permitted, so nothing here is on GitHub yet.

## Roadmap status

Item codes refer to the audit and roadmap in `docs/retail-enterprise-plan.md`, section 6.

| Item                                   | Status                       | Notes                                                                                                                                                                          |
| -------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1 Clean-environment CI                | Done locally                 | Typecheck, lint, format, tests, migrations and Turborepo build pass from a clean install. Not yet run on GitHub Actions.                                                       |
| A2 AI model and access                 | Done, except a live call     | Current model, structured outputs, login on all 10 AI routes, shared Postgres rate limit. No live API call made (no key in this environment, and calls cost money).            |
| A3 Scoped assumptions and saved models | Done for the valuation page  | Per-user cost of debt; saved, versioned models with workspace sharing. Research Integrity and model audit still read the legacy shared value on purpose (see limitations).     |
| A4 Equity bridge                       | Done, except option dilution | NCI, preferred, finance and operating leases, equity-method investments, short-term investments. Checked with hand-worked examples; not yet checked against five real filings. |
| A5 XBRL fixtures                       | Partly done                  | Insurer, REIT, retailer and 52/53-week years, IPO, minority interest, lease parts. Cash-flow-to-cash reconciliation not added.                                                 |
| A6 Shared cache and FMP budget         | Not started                  | Next reliability item.                                                                                                                                                         |
| A7 Sector-fit warnings                 | Done                         | Banks, insurers, REITs, financial-shaped statements, short history.                                                                                                            |
| Retail (R1–R5)                         | Not started                  | Phase Two.                                                                                                                                                                     |
| Enterprise (E1–E6)                     | Not started                  | Phase Three. Saved models (A3) are its foundation.                                                                                                                             |
| AI (AI1–AI4)                           | Not started beyond A2        | Phase Four. Any feature that adds API spend waits for approval.                                                                                                                |
| Beta feedback system                   | Not started                  | No beta testing has happened.                                                                                                                                                  |

## Phase One: critical foundation

### 1. CI, environment and formatting (commits `eca477b`, `51f1490`)

- `DIRECT_URL` added to the CI job and `.env.example`; migrations failed without it.
- `turbo.json` passes database, SEC, FMP and Anthropic variables through to the build, which strict env mode had been dropping.
- FMP tests stub their API key instead of depending on the developer's environment.
- Prettier applied to the whole repository in one formatting-only commit.

### 2. AI security and model update (commit `0f3e8ca`)

- `claude-sonnet-4-5` was retired on 2026-11-30. Default is now `claude-sonnet-5-5`, overridable with `ANTHROPIC_MODEL`.
- Forced `tool_choice` is rejected by current models, so responses use structured outputs (`output_config.format`). The schema converter strips keywords the API does not accept; zod still enforces them after parsing. Refusals and truncated output raise clear errors.
- Effort defaults to `low` (`ANTHROPIC_EFFORT`) to keep cost down.
- All 10 AI routes require sign-in (six were public) and share a per-user limit stored in Postgres, so it holds across server instances. It fails closed.
- AI explanations of research events no longer run on page views unless `AI_AUTO_EXPLAIN_EVENTS=true`.
- The public integrity audit-log endpoint no longer returns workspace entries (it exposed coverage assignments and user IDs).

### 3. Per-user assumptions and saved, versioned models (commit `015c1b6`)

- `UserValuationAssumption` holds each user's cost-of-debt override. One user's change no longer affects anyone else. The old company-wide value is kept read-only and shown, labelled, until the user saves or clears their own.
- `ValuationModel` and `ValuationModelVersion`: versions are append-only. Each stores validated assumptions plus inputs and outputs recalculated on the server, so a saved number never comes from the browser.
- Access: the owner can do everything; a model shared with a workspace can be read by members, and analysts and above can add versions; only the owner shares or deletes; everyone else gets "not found".
- API: list and create per company, get, rename or share, delete, add version, get version, compare two versions.
- Valuation page: a Saved models panel to save, add versions, load any version and see what changed.

### 4. Equity bridge (commit `1caffdb`)

Equity value = EV + cash + short-term investments + equity-method investments − debt − finance leases − preferred stock − minority interest, and − operating leases only if the analyst opts in (forecast cash flow is already after rent, so subtracting both would double count). Cash and debt remain required. Other items that are not reported count as zero and are labelled "Not reported" on the page.

New XBRL fields and columns for each item. Lease totals use the tagged total, or current plus noncurrent when only the parts are tagged; one part alone stays null.

Comps still use cash and debt only, to match how peer enterprise values are built.

### 5. Sector fit, fiscal years and fixtures (commit `7297ac1`)

- Warnings when a free-cash-flow DCF is the wrong tool (banks, insurers, REITs, or financial-company statement shape when no profile data is available) and when there are fewer than three years of history.
- Bug fixed: a 52/53-week year ending in the first week of January (for example 2022-01-01) was labelled as the following year and collided with it. It is now labelled the prior year. The new test fails on the old code.
- Balance-sheet check adds minority interest when equity came from the parent-only tag, removing false warnings for companies with minority interest.

### 6. Wrap-up fixes

- Version comparison now shows a newly added setting field by field ("equityBridge.subtractOperatingLeases: — → true") instead of as a whole object.

## Verification

Independent worked examples (calculated by hand before running code):

- Bridge example A: EV 10,000 + 800 + 200 + 150 − 2,500 − 300 − 400 − 250 = 7,700; with operating leases (1,000) subtracted, 6,700. Matches.
- Engine: $100M of net claims on 100M shares lowers the implied price by exactly $1.00. Matches.
- Browser check against a seeded company (100M shares, $150M operating leases): opting in moved the price from $27.26 to $25.76, exactly $1.50. Bridge on the page: $2.99B + $200M + $50M − $450M − $150M − $60.78M ≈ $2.58B. Matches.
- Saved model reproducibility: re-running the engine on a stored version gives the stored output to within 1e-12 relative (Postgres JSON can drop the 17th significant digit).

Checks at the end of Phase One: typecheck, lint, format and Turborepo build pass; 1,435 tests pass; browser workflow (register, open valuation, save model, opt into leases, save version, compare, reload, load v1) passed with no console errors.

## Known limitations and open issues

- Nothing is pushed. The branch exists only in the build environment until push access is granted.
- No live Anthropic call has been made since the model change. First live call should be watched in staging.
- Research Integrity, the model audit and the integrity snapshot use Atlas defaults plus the legacy shared cost of debt, not any one user's. That keeps company-wide integrity results the same for everyone, but they can differ from what a user sees on their own valuation page.
- Retail quick valuation and the AI research context use default assumptions, not saved models.
- Companies synced before the new balance-sheet columns existed show the new bridge items as "Not reported" until their financials are synced again. Likewise, a 52/53-week filer synced before the fiscal-year fix keeps its old year labels until re-synced; old period rows may need clean-up.
- Preferred stock and minority interest are book values. Some filers include finance leases inside reported debt; the tags don't always say, so large lessees should be checked against the filing.
- The bridge has not yet been checked against five real companies' filings, which the roadmap asks for. This needs network access to SEC data.
- Option and RSU dilution beyond diluted shares is not modelled.
- Sector detection depends on FMP profile text; without an FMP key only bank- and insurer-shaped statements are caught, not REITs.
- WACC debt weight still uses reported debt only (no leases or preferred).
- Public data routes still call FMP and SEC on demand (A6).
- Page-level authentication middleware does not exist; protection is per route.
