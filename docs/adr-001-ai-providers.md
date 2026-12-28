# ADR-001: One AI entry point, provider chosen by AI_PROVIDER

**Status:** Accepted
**Date:** 2026-12-13
**Deciders:** Project owner (approves any paid provider)

## Context

Every AI feature (Retail assistant, filing and earnings analysis, research
reports, Enterprise assistants) called Anthropic through one function,
`requestStructuredCompletion`. The private beta needs to run on free tiers
(Groq, Gemini) without paid spend. Requirements: choose the provider by
configuration, keep keys on the server, never fall back to a paid provider,
record token usage by provider, model, user and feature, and give a clear
message when a quota runs out. Auth, rate limits and zod validation of every
answer must stay as they are.

## Decision

- `lib/ai/aiClient.ts` is the only entry point. It reads `AI_PROVIDER`
  (`groq`, `gemini` or `anthropic`), checks an app-wide rolling 24-hour
  budget, calls one adapter, and records the call in `ai_usage`.
- Adapters: `providers/groq.ts` (groq-sdk, strict JSON schema),
  `providers/gemini.ts` (@google/genai, `responseJsonSchema`) and
  `anthropicClient.ts` (structured outputs). Each maps its SDK's errors to
  `AiRequestError` / `AiQuotaError` with messages written by Atlas.
- `providerConfig.ts` holds models and default budgets. AI is off when
  `AI_PROVIDER` is unset. Anthropic also needs `AI_ALLOW_PAID_PROVIDER=true`.
- No fallback: if the selected provider fails, the request fails.
- Answers are still validated by zod in `runStructuredAnalysis`; malformed,
  truncated or refused replies are errors, never partial results.

## Options considered

### A: Adapters behind one function (chosen)

| Dimension        | Assessment                                          |
| ---------------- | --------------------------------------------------- |
| Complexity       | Low: one seam already existed                       |
| Cost             | Free tiers by default; paid needs two settings      |
| Scalability      | Budget counted in Postgres, shared across instances |
| Team familiarity | Same call shape as before                           |

Pros: feature code unchanged; switching provider is one variable.
Cons: each SDK's JSON-schema support differs slightly; zod covers the gap.

### B: OpenAI-compatible endpoint for every provider

Pros: one client. Cons: Gemini's compatibility layer is a second-class API,
and Anthropic's is not the official SDK. Rejected.

### C: Router library (LangChain, Vercel AI SDK)

Pros: many providers. Cons: new dependency surface for three providers;
less control over error text and usage records. Rejected.

## Consequences

- Easier: comparing providers, cost tracking per user and feature, admin view.
- Harder: Groq's free plan (8,000 tokens a minute) cannot run Enterprise
  long-filing analyses; those need a larger plan or Gemini. Retail questions
  (about 2,000 input tokens) fit.
- Gemini free tier: Google may use prompts, including human review. The Ask
  page tells testers this when Gemini is selected.
- Revisit: free-tier limits change often; check them before launch.

## Action items

1. [x] Adapters, budget, usage table, admin view, tests (mocked SDKs).
2. [ ] Live comparison once keys are added to the environment (M2).
3. [ ] Confirm each provider's current free limits in its console before launch.
