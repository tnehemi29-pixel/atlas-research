import { z } from 'zod';
import type { DcfAssumptions } from './types';
import type { ScenarioDeltas } from './scenarios';

/**
 * Structural validation for DcfAssumptions arriving from a client (saving a
 * model version). It checks shape and that every number is finite and inside
 * a wide sanity band; economic judgment (terminal growth below WACC and the
 * like) stays in the engine's own validate.ts, which reports issues rather
 * than rejecting the save.
 */

const finite = z.number().finite();
const ratio = finite.min(-1).max(10); // growth rates, margins, percent-of-revenue drivers
const rate = finite.min(-0.5).max(1); // tax, discount-rate components

const driver = z
  .object({
    method: z.enum(['historicalAverage', 'percentOfRevenue', 'flatAmount']),
    percentOfRevenue: ratio,
    flatAmount: finite,
  })
  .strict();

export const dcfAssumptionsSchema = z
  .object({
    forecastYears: z.union([z.literal(3), z.literal(5), z.literal(7), z.literal(10)]),
    revenue: z
      .object({
        method: z.enum(['historicalGrowth', 'userGrowth', 'fade']),
        userGrowthRates: z.array(ratio).max(10),
        fadeStartGrowth: ratio,
        fadeEndGrowth: ratio,
      })
      .strict(),
    margin: z
      .object({
        method: z.enum(['historicalAverage', 'user', 'gradual']),
        userMargin: ratio,
        gradualStartMargin: ratio,
        gradualEndMargin: ratio,
      })
      .strict(),
    tax: z.object({ method: z.enum(['historical', 'user']), userRate: rate }).strict(),
    da: driver,
    capex: driver,
    nwc: driver,
    wacc: z
      .object({
        riskFreeRate: rate,
        equityRiskPremium: rate,
        beta: finite.min(-5).max(10),
        betaSource: z.enum(['estimate', 'user']),
        costOfDebtMethod: z.enum(['historical', 'user']),
        costOfDebtUser: rate,
        marketCapOverride: finite.positive().nullable().optional(),
      })
      .strict(),
    terminalValue: z
      .object({
        method: z.enum(['perpetuityGrowth', 'exitMultiple']),
        perpetuityGrowthRate: rate,
        exitMultiple: finite.min(0).max(200),
      })
      .strict(),
    equityBridge: z.object({ subtractOperatingLeases: z.boolean() }).strict().optional(),
  })
  .strict();

export const scenarioDeltasSchema = z
  .object({
    revenueGrowthDelta: finite.min(-1).max(1),
    marginDelta: finite.min(-1).max(1),
    equityRiskPremiumDelta: finite.min(-0.5).max(0.5),
  })
  .strict();

// Compile-time check that the schemas and the engine's types stay in step.
type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const _assumptionsMatch: AssertEqual<z.infer<typeof dcfAssumptionsSchema>, DcfAssumptions> = true;
const _deltasMatch: AssertEqual<z.infer<typeof scenarioDeltasSchema>, ScenarioDeltas> = true;
void _assumptionsMatch;
void _deltasMatch;
