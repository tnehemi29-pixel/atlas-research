# Atlas Retail: beta launch plan

Prepared 2026-12-12 for a private beta with about 10 external testers. No paid service has been bought or turned on. Every cost below is an estimate, and the sources are listed at the end.

## 1. Market data (FMP)

### What the code needs

Retail calls three FMP endpoints, all in `apps/web/lib/providers/fmp.ts`:

| Endpoint         | Used for                                           | Without FMP                                                     |
| ---------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| `/profile`       | Share price, market cap, beta, sector and industry | The user types today's price. Beta defaults to 1.0 and says so. |
| `/stock-peers`   | Peer candidates for the Peers tab                  | The Peers tab says it needs live prices and shows nothing.      |
| `/search-symbol` | Company search                                     | Search falls back to SEC's company list (tested with "costco"). |

Enterprise also calls `/historical-price-eod/full` and the earnings-call transcript endpoints. Retail doesn't need them.

Call volume:

- A company page makes one `/profile` call, then caches the quote in the database for 15 minutes.
- A Peers tab makes up to 21 calls: one `/stock-peers` and up to 20 `/profile`.
- A busy tester might open 30 company pages and 15 peer pages a day. That is about 30 + 15 × 21 ≈ 345 calls before caching, or roughly 3,500 a day for 10 testers in the worst case.
- The free tier allows 250 calls a day, so it would run out after one tester's heavy session.
- Starter allows 300 calls a minute, and 10 people won't come close.

### Plans and prices

FMP's own pricing and terms pages refused automated access (HTTP 403), so the figures below come from third-party write-ups checked in November and December 2026. Check FMP's site before buying.

| Plan         | Price (monthly / billed annually) | Limit                             | Coverage           |
| ------------ | --------------------------------- | --------------------------------- | ------------------ |
| Basic (free) | $0                                | 250 calls a day                   | Limited            |
| Starter      | $29 / $19 a month                 | 300 calls a minute, 20 GB a month | US                 |
| Premium      | $69 / $49 a month                 | 750 calls a minute                | Adds UK and Canada |
| Ultimate     | $139 / $99 a month                | 3,000 calls a minute              | Global             |

**Minimum plan: Starter.** It should cover `/profile`, `/stock-peers` and `/search-symbol` for US companies, but endpoint access per plan needs confirming on FMP's site. Premium or above is only needed for non-US companies or Enterprise transcripts.

### Licensing: the real blocker

FMP's terms say its individual plans may not be used commercially, and that business or organizational use needs a separate commercial agreement. Third-party summaries add that showing FMP data to other people needs a data display license.

Showing prices to 10 outside testers in a product is probably on the wrong side of that line, even though it's free and private. I could not read the official terms page myself, so this needs a written answer from FMP before a key goes into production. Commercial pricing isn't published.

**Recommendation:** start the beta without FMP. Everything except live prices and the Peers tab works, and both gaps are explained on the page. At the same time, ask FMP in writing whether a private, unpaid 10-person beta is allowed on Starter, and what a display license would cost if not. Only buy once you have that answer.

## 2. AI assistant (Anthropic) costs

### Measured inputs

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`). Official price: $2 per million input tokens and $10 per million output tokens.
- **Prompt size per question:** about 1,900–2,200 tokens, measured from the real prompt built for COST and SMOKE. That's the character count ÷ 3.5, not a billed count. The estimates below budget 2,500.
- **Output cap:** 1,500 tokens, enforced by `max_tokens`. No extended thinking is used, so the cap holds.
- **Typical answer:** assumed to be about 800 tokens. This hasn't been measured, because no live call has been made.

Per question:

- Typical: 2,500 × $2/M + 800 × $10/M = $0.005 + $0.008 = **$0.013**
- Worst case: 2,500 × $2/M + 1,500 × $10/M = $0.005 + $0.015 = **$0.020**

### Scenarios for 10 testers over a 4-week beta

| Scenario                                             | Questions | Typical cost | Worst case |
| ---------------------------------------------------- | --------- | ------------ | ---------- |
| Light: 2 a week each                                 | 80        | $1.04        | $1.60      |
| Expected: 3 a session, 3 sessions a week             | 360       | $4.68        | $7.20      |
| Heavy: 5 a day, every day                            | 1,400     | $18.20       | $28.00     |
| Ceiling allowed by the plan quota: 20 a day, 31 days | 6,200     | $80.60       | $124.00    |

The ceiling is the most the quota allows, about $4 a day across all 10 testers.

The Enterprise AI tools are now off for everyone not on `ENTERPRISE_AI_EMAILS` (see section 4), so they add nothing unless you add your own email.

### Recommended spending limit

- Create a separate Claude Console workspace and key just for the beta, so its spend is visible on its own.
- Set a **$25 monthly spend limit** on that workspace, with an email alert at **$10**. The heavy scenario fits under the limit with room to spare. If the limit is reached, AI requests start failing, and the Ask tab shows an error instead of an answer.
- If you want a lower ceiling, cut the Beta plan's quota from 20 to 10 questions a day in `apps/web/lib/entitlements/index.ts`. That halves the worst case to about $62 a month.

## 3. API key handling

Checked in the code and the production build:

- `ANTHROPIC_API_KEY` and `FMP_API_KEY` are read only by server code (`lib/ai/anthropicClient.ts`, `lib/providers/fmp.ts` and server services). No variable uses the `NEXT_PUBLIC_` prefix. The client bundle contains the name `ANTHROPIC_API_KEY` only inside a UI message, never a value.
- `.env` is gitignored, and no `.env` file is tracked. `.env.example` holds empty values and now documents every variable below.
- In production, set keys in the hosting provider's encrypted environment settings, not in a file. Give each environment its own key, so a preview deploy can't spend the production budget.
- Rotate a key at once if it ever shows up in a log, a screenshot or a chat.

## 4. Changes made for the beta

- **Invite-only registration.** In production, creating an account requires `REGISTRATION_INVITE_CODE`. If the variable is missing, registration is closed. This stops strangers from creating accounts and using AI quota.
- **Enterprise AI allowlist.** The 10 Enterprise AI routes now need the user's email in `ENTERPRISE_AI_EMAILS`. Before this, any signed-in user, testers included, could call them with filing-sized prompts and up to 8,192 output tokens each.
- **R5:** every Retail metric links to a short lesson. Covered by tests and a browser link check.

## 5. Deployment checklist

### Before deploying

- [ ] GitHub push access granted, and the branch `claude/retail-enterprise-beta` pushed (13 commits).
- [ ] Hosting and database chosen. The codebase assumes Next.js plus Postgres (Neon is mentioned in the plan). This is your decision.
- [ ] Production database created, with backups or point-in-time recovery turned on.

### Environment variables (production)

| Variable                    | Required                  | Value                                                               |
| --------------------------- | ------------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`              | Yes                       | Pooled connection string                                            |
| `DIRECT_URL`                | Yes                       | Direct (non-pooled) string, used by migrations                      |
| `SEC_USER_AGENT`            | Yes                       | `Atlas Research <a real contact email>`. SEC blocks generic agents. |
| `REGISTRATION_OPEN`         | No                        | `true` lets anyone sign up with no code (public release)            |
| `REGISTRATION_INVITE_CODE`  | Unless registration open  | A long random code, shared only with testers                        |
| `BETA_ADMIN_EMAILS`         | Yes                       | Your email                                                          |
| `ENTERPRISE_AI_EMAILS`      | No                        | Your email; add `*` to open Enterprise AI to everyone, capped daily |
| `ENTERPRISE_AI_DAILY_LIMIT` | No                        | Daily Enterprise AI requests for `*` users (default 3)              |
| `ANTHROPIC_API_KEY`         | Only for AI               | Beta workspace key, after approval                                  |
| `ANTHROPIC_MODEL`           | No                        | `claude-sonnet-5-5` (default)                                       |
| `ANTHROPIC_EFFORT`          | No                        | `low` (default)                                                     |
| `AI_AUTO_EXPLAIN_EVENTS`    | No                        | `false`. Keep off: it makes AI calls nobody asked for.              |
| `FMP_API_KEY`               | Only for prices and peers | After FMP confirms licensing                                        |

### Migrations

- [ ] Run `pnpm --filter web exec prisma migrate deploy` against production with `DIRECT_URL` set. There are 25 migrations, the last being `retail_plan_feedback_events`.
- [ ] Confirm the `product_events`, `beta_feedback` and `retail_plan` columns exist.
- [ ] Don't copy the local database. Its feedback and event rows are automated test entries.

### Authentication

- [ ] Sign up on the live site with the invite code. Signing up without it should fail.
- [ ] Check that the session cookie is `Secure` and `HttpOnly` over HTTPS. It is set this way when `NODE_ENV=production`.
- [ ] Send testers `https://<host>/register?next=/retail` and the invite code. The bare site root still shows an old developer page.
- [ ] There is no password-reset flow. A tester who forgets their password needs you to reset it in the database, or a new account.

### Admin access

- [ ] Open `/retail/admin/beta` with your account. It should show empty counts.
- [ ] Open it signed out or as a tester. It should return 404.

### Monitoring

- [ ] Uptime check on `GET /api/v1/health`, which returns 200 when healthy and 503 otherwise.
- [ ] Use the host's request and error logs. No error-tracking service is installed. Sentry's free tier would be the next step; it's a new service, so it needs your approval.
- [ ] Turn on spend alerts in the Claude Console at $10 and the limit at $25.
- [ ] Check the admin page about twice a week. Confusion is reported by page.

### Smoke test on the live site

- [ ] Search "costco", open the company page and check that FY2024 revenue shows $254.45B.
- [ ] Valuation with a typed price, What You Have to Believe check lines, and save and reload a model.
- [ ] A second account can't see the first account's model.
- [ ] Quick feedback and the survey both appear on the admin page.
- [ ] If AI is on, ask one question and check the citations and that the cost appears in the Console.

### Rollback

- [ ] To turn AI off without redeploying, remove `ANTHROPIC_API_KEY`. The Ask tab then shows as unavailable.
- [ ] To stop new sign-ups, remove `REGISTRATION_INVITE_CODE`.

## 6. Issues that could stop 10 testers

Must fix before inviting:

1. **No deployment yet.** This is blocked on push access and the hosting choice.
2. **Production environment variables** from section 5, especially the invite code and `SEC_USER_AGENT`.

Will affect the experience, but the beta can run with them:

3. **No live prices.** Testers type the price. That's one extra step, explained on the page, and it adds work for people who don't know where to look it up.
4. **Peers tab empty** until FMP is licensed.
5. **AI assistant off** until you approve the key and spend limit.
6. **Bare site root shows a developer page.** Send the `/retail` link.
7. **No password reset.**
8. **First load of a new company is slower.** It fetches and parses SEC filings on first view; later views are cached. I haven't timed it on production hosting.
9. **Rate limits for feedback and events are per server instance.** They are kept in memory, so on serverless hosting they are looser than written. That's fine for 10 people.
10. **Lessons are checked by tests, not yet by a second person.** Each worked example is recomputed against the engine, but someone with finance training should still read them once.

Not tested at all: live AI answers, the peer table with real data, and any deployment.

## Sources

- Claude pricing (official): https://platform.claude.com/docs/en/about-claude/pricing
- FMP pricing summaries: https://edgrapi.com/blog/financial-modeling-prep-api-pricing, https://www.findmymoat.com/tools/financial-modeling-prep-fmp, https://tradingdatacompare.com/providers/financial-modeling-prep/
- FMP pricing page (blocked automated access; check by hand): https://site.financialmodelingprep.com/pricing-plans
- FMP terms (as quoted in search results; check by hand): https://site.financialmodelingprep.com/terms-of-service
