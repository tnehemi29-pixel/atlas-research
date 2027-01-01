# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences with equal weight:

- **Individual investors** (Atlas Retail): people researching a stock on their own who want to understand the business, estimate its value and judge whether the price makes sense, without a finance background.
- **Analysts and research teams** (Atlas Enterprise): people who read filings and earnings calls for work, build valuation models and cases, and review each other's work before it goes out.

## Product Purpose

Company research built on SEC filings. Retail guides a person from "what does this company earn" to "what is it worth and what does its price assume". Enterprise is the full research desk: filing and earnings analysis, valuation and comps, watchlists, portfolios, alerts, and team workspaces with review. Success is a visitor who finishes a piece of research and trusts the numbers because they can see where each came from.

## Positioning

- Every figure comes straight from the company's 10-K and 10-Q filings, with the source shown.
- "What You Have to Believe" works backwards from today's share price to the growth and margins it implies.
- A transparent discounted cash flow model with bear, base and bull cases the user can change.
- An AI assistant that answers from the company's own filings and cites them.

## Operating Context

Visitors arrive at the homepage, often signed out. Company research is open to everyone in both products; saving work, AI tools and personal areas need a free account. Retail (`/retail`) and Enterprise (`/dashboard` and the tools around it) share one login and one deployment.

## Capabilities and Constraints

- Next.js 14 App Router, Tailwind, Prisma on Postgres, hosted on Vercel.
- Accounts are free. Registration is open (no invite code).
- AI runs on a free provider tier with shared daily limits; Enterprise AI is capped per user per day.
- Atlas is a research and education tool, not investment advice; this disclaimer must stay visible.

## Brand Commitments

- Name: Atlas Research, with products Atlas Retail and Atlas Enterprise.
- Voice: plain, specific, no hype. Claims must match what the product actually does.

## Evidence on Hand

No testimonials, user counts, press, benchmarks or pricing exist. Do not invent any.

## Product Principles

1. Show the source. A number without its filing is not finished.
2. Explain, don't impress. Plain language over jargon, for both audiences.
3. Free to start. Search without an account; a free account opens everything.
4. Two products, one truth: Retail and Enterprise read the same filings.

## Accessibility & Inclusion

Target WCAG 2.2 AA: labelled inputs, visible focus, sufficient contrast, keyboard-usable search.
