import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { buildDefaultAssumptions } from '@/lib/valuation/engine';
import { buildWaccResult } from '@/lib/valuation/wacc';
import type { DcfAssumptions, DcfMarketData, ValidationIssue } from '@/lib/valuation/types';
import { needsCostOfDebtAssumption } from '@/lib/valuation/costOfDebtAssumption';
import { CostOfDebtAssumptionCard } from './CostOfDebtAssumptionCard';
import { ValidationIssues } from './ValidationIssues';
import { WaccPanel } from './WaccPanel';

// Vitest's esbuild transform compiles the components' JSX with the classic
// runtime (React.createElement), while Next's build uses the automatic one —
// so the components don't import React themselves. Providing it here keeps
// the shared vitest config (and the components) untouched. Only read at
// render time, so setting it after the imports is early enough.
(globalThis as { React?: typeof React }).React = React;

/**
 * Server-rendered markup checks for the analyst-input UX. This codebase has
 * no React Testing Library (see WaccPanel.test.ts), so these render to a
 * static string with react-dom/server and assert on what the analyst would
 * read — enough to pin the copy, the required fields, and the labelling of
 * analyst assumptions vs. calculated / unavailable values. Interactive
 * behavior (typing, submit) is covered by the pure validation tests in
 * lib/valuation/costOfDebtAssumption.test.ts and the local smoke test.
 */

const marketDataNoInterest: DcfMarketData = {
  currentSharePrice: 150,
  marketCapitalization: 800_000_000,
  totalDebt: 200_000_000,
  cash: 50_000_000,
  dilutedSharesOutstanding: 10_000_000,
  beta: 1.2,
  interestExpense: null,
};

const ASSUMPTION_ISSUE: ValidationIssue = {
  severity: 'ERROR',
  field: 'wacc',
  message:
    'Analyst assumption required — historical cost of debt is unavailable in the latest filing (interest expense is not broken out). Enter a sourced pre-tax cost-of-debt assumption to complete WACC.',
  assumptionRequired: true,
};

function renderPanel(options: {
  assumptions?: DcfAssumptions;
  marketData?: DcfMarketData;
  savedRate?: number | null;
  savedSource?: string | null;
  issues?: ValidationIssue[];
}) {
  const marketData = options.marketData ?? marketDataNoInterest;
  const assumptions = options.assumptions ?? buildDefaultAssumptions(marketData);
  const wacc = buildWaccResult(assumptions.wacc, marketData, 0.21);
  return renderToStaticMarkup(
    createElement(WaccPanel, {
      assumptions,
      onChange: vi.fn(),
      wacc,
      marketData,
      savedCostOfDebtOverride: options.savedRate ?? null,
      savedCostOfDebtSource: options.savedSource ?? null,
      needsCostOfDebtAssumption: needsCostOfDebtAssumption(options.issues ?? []),
      onSaveCostOfDebtOverride: vi.fn(),
      onClearCostOfDebtOverride: vi.fn(),
    }),
  );
}

describe('ValidationIssues — missing cost of debt', () => {
  const html = renderToStaticMarkup(
    createElement(ValidationIssues, { issues: [ASSUMPTION_ISSUE] }),
  );

  it('presents the "One assumption needed" state instead of an error', () => {
    expect(html).toContain('One assumption needed');
    expect(html).toContain('interest expense is not separately reported in the');
    expect(html).toContain('sourced pre-tax cost-of-debt assumption');
    expect(html).not.toContain('The model cannot resolve');
    expect(html).not.toContain('border-red');
  });

  it('links to the input', () => {
    expect(html).toContain('href="#wacc-cost-of-debt"');
  });

  it('still renders a genuine data error as an error alongside it', () => {
    const both = renderToStaticMarkup(
      createElement(ValidationIssues, {
        issues: [
          ASSUMPTION_ISSUE,
          { severity: 'ERROR', field: 'cash', message: 'Cash & equivalents is unavailable.' },
        ],
      }),
    );
    expect(both).toContain('The model cannot resolve');
    expect(both).toContain('One assumption needed');
  });
});

describe('CostOfDebtAssumptionCard', () => {
  const html = renderToStaticMarkup(createElement(CostOfDebtAssumptionCard, { onSubmit: vi.fn() }));

  it('explains what is missing, why, and what the analyst provides', () => {
    expect(html).toContain('One assumption needed');
    expect(html).toContain('Atlas couldn&#x27;t calculate a historical cost of debt');
    expect(html).toContain('Enter a sourced pre-tax cost-of-debt assumption to complete WACC.');
    expect(html).toContain('this assumption directly affects the DCF valuation');
  });

  it('shows the model dependency chain', () => {
    for (const step of ['Analyst assumption', 'Pre-tax cost of debt', 'WACC', 'DCF valuation'])
      expect(html).toContain(step);
  });

  it('has a required pre-tax cost of debt (%) field and a required source field, both empty — nothing is pre-filled', () => {
    expect(html).toContain('Pre-tax cost of debt');
    expect(html).toContain('Source');
    expect(html.match(/aria-required="true"/g)).toHaveLength(2);
    expect(html).toContain('value=""');
    expect(html).not.toMatch(/value="[^"]+"/);
  });

  it('shows no validation errors before the analyst interacts', () => {
    expect(html).not.toContain('role="alert"');
  });
});

describe('WaccPanel — analyst-input state', () => {
  it('missing historical cost of debt (company with debt): shows the card, no WACC is produced, and cost of debt reads Unavailable', () => {
    const html = renderPanel({ issues: [ASSUMPTION_ISSUE] });
    expect(html).toContain('One assumption needed');
    expect(html).toContain('Apply and save assumption');
    expect(html).toContain('Cost of debt: unavailable');
    expect(html).toContain('>Unavailable<');
    expect(html).not.toContain('— Analyst assumption'); // nothing has been assumed
  });

  it('does not show the card for a debt-free company (no assumption needed)', () => {
    const html = renderPanel({ marketData: { ...marketDataNoInterest, totalDebt: 0 }, issues: [] });
    expect(html).not.toContain('One assumption needed');
  });

  it('calculated cost of debt (interest expense available): labelled Calculated, not an analyst assumption', () => {
    const html = renderPanel({
      marketData: { ...marketDataNoInterest, interestExpense: 10_000_000 },
      issues: [],
    });
    expect(html).not.toContain('One assumption needed');
    expect(html).toContain('Cost of debt: 5.00% — Calculated');
    expect(html).not.toContain('— Analyst assumption');
  });

  it('a saved analyst assumption: shows the rate as an Analyst assumption together with its source', () => {
    const base = buildDefaultAssumptions(marketDataNoInterest);
    const assumptions: DcfAssumptions = {
      ...base,
      wacc: { ...base.wacc, costOfDebtMethod: 'user', costOfDebtUser: 0.045 },
    };
    const html = renderPanel({
      assumptions,
      savedRate: 0.045,
      savedSource: 'FY2025 10-K debt footnote',
      issues: [],
    });

    expect(html).not.toContain('One assumption needed');
    expect(html).toContain('Cost of debt: 4.50% — Analyst assumption');
    expect(html).toContain('Source: FY2025 10-K debt footnote');
    expect(html).toContain('Saved source: FY2025 10-K debt footnote');
    // The row badge says Analyst assumption; the company-reported total debt stays "Actual".
    expect(html).toContain('>Analyst assumption<');
    expect(html).toContain('>Actual<');
    expect(html).not.toContain('Cost of debt: unavailable');
  });

  it('a saved assumption with no recorded source says so', () => {
    const base = buildDefaultAssumptions(marketDataNoInterest);
    const assumptions: DcfAssumptions = {
      ...base,
      wacc: { ...base.wacc, costOfDebtMethod: 'user', costOfDebtUser: 0.045 },
    };
    const html = renderPanel({ assumptions, savedRate: 0.045, savedSource: null, issues: [] });
    expect(html).toContain('Source: not recorded');
    expect(html).toContain('No source was recorded with the saved assumption.');
  });
});
