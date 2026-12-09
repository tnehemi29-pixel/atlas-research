/**
 * Enterprise value -> equity value, with every claim on the business listed
 * as its own line.
 *
 *   Equity value = EV
 *                + cash and equivalents          (required)
 *                + short-term investments
 *                + equity-method investments
 *                - total debt                    (required)
 *                - finance lease liabilities
 *                - operating lease liabilities   (only when opted in)
 *                - preferred stock
 *                - noncontrolling interest
 *
 * Cash and debt are required: if either is missing the equity value is null,
 * as before. The other items are often genuinely absent (most companies have
 * no preferred stock or minority interest), so a missing value counts as
 * zero, but the line is marked "not reported" so the reader sees that
 * nothing was found rather than a confident zero.
 *
 * Operating leases are excluded by default. Atlas's free cash flow is after
 * operating lease expense (it sits inside EBIT under US GAAP), so also
 * subtracting the lease liability would count the same obligation twice.
 * Analysts who adjust EBIT for leases elsewhere can opt in.
 */

export type BridgeLineKey =
  | 'cash'
  | 'shortTermInvestments'
  | 'equityMethodInvestments'
  | 'totalDebt'
  | 'financeLeaseLiabilities'
  | 'operatingLeaseLiabilities'
  | 'preferredStock'
  | 'noncontrollingInterest';

export type BridgeLineStatus = 'reported' | 'notReported' | 'excluded' | 'missingRequired';

export interface EquityBridgeLine {
  key: BridgeLineKey;
  label: string;
  /** +1 adds to equity value, -1 subtracts. */
  sign: 1 | -1;
  /** The balance-sheet value as reported (positive), or null if not reported. */
  reportedAmount: number | null;
  /** What actually moved equity value: sign x amount, 0 when not reported or excluded. */
  appliedAmount: number;
  status: BridgeLineStatus;
}

export interface EquityBridgeInputs {
  cash: number | null;
  totalDebt: number | null;
  shortTermInvestments?: number | null;
  equityMethodInvestments?: number | null;
  financeLeaseLiabilities?: number | null;
  operatingLeaseLiabilities?: number | null;
  preferredStock?: number | null;
  noncontrollingInterest?: number | null;
}

export interface EquityBridgeOptions {
  subtractOperatingLeases?: boolean;
}

export interface EquityBridgeResult {
  enterpriseValue: number | null;
  lines: EquityBridgeLine[];
  equityValue: number | null;
}

interface LineDef {
  key: BridgeLineKey;
  label: string;
  sign: 1 | -1;
  required: boolean;
}

const LINES: LineDef[] = [
  { key: 'cash', label: 'Cash and equivalents', sign: 1, required: true },
  { key: 'shortTermInvestments', label: 'Short-term investments', sign: 1, required: false },
  {
    key: 'equityMethodInvestments',
    label: 'Equity-method investments',
    sign: 1,
    required: false,
  },
  { key: 'totalDebt', label: 'Total debt', sign: -1, required: true },
  {
    key: 'financeLeaseLiabilities',
    label: 'Finance lease liabilities',
    sign: -1,
    required: false,
  },
  {
    key: 'operatingLeaseLiabilities',
    label: 'Operating lease liabilities',
    sign: -1,
    required: false,
  },
  { key: 'preferredStock', label: 'Preferred stock', sign: -1, required: false },
  { key: 'noncontrollingInterest', label: 'Noncontrolling interest', sign: -1, required: false },
];

export function buildEquityBridge(
  enterpriseValue: number | null,
  inputs: EquityBridgeInputs,
  options: EquityBridgeOptions = {},
): EquityBridgeResult {
  let missingRequired = false;

  const lines = LINES.map((def): EquityBridgeLine => {
    const raw = inputs[def.key];
    const reportedAmount = raw === undefined || raw === null || !Number.isFinite(raw) ? null : raw;

    if (def.key === 'operatingLeaseLiabilities' && !options.subtractOperatingLeases) {
      return { ...lineBase(def), reportedAmount, appliedAmount: 0, status: 'excluded' };
    }
    if (reportedAmount === null) {
      if (def.required) missingRequired = true;
      return {
        ...lineBase(def),
        reportedAmount,
        appliedAmount: 0,
        status: def.required ? 'missingRequired' : 'notReported',
      };
    }
    return {
      ...lineBase(def),
      reportedAmount,
      appliedAmount: def.sign * reportedAmount,
      status: 'reported',
    };
  });

  const equityValue =
    enterpriseValue === null || missingRequired
      ? null
      : lines.reduce((sum, line) => sum + line.appliedAmount, enterpriseValue);

  return { enterpriseValue, lines, equityValue };
}

function lineBase(def: LineDef) {
  return { key: def.key, label: def.label, sign: def.sign };
}

/** Reads the bridge inputs off the DCF market data (latest balance sheet). */
export function equityBridgeInputsFrom(marketData: EquityBridgeInputs): EquityBridgeInputs {
  return {
    cash: marketData.cash,
    totalDebt: marketData.totalDebt,
    shortTermInvestments: marketData.shortTermInvestments,
    equityMethodInvestments: marketData.equityMethodInvestments,
    financeLeaseLiabilities: marketData.financeLeaseLiabilities,
    operatingLeaseLiabilities: marketData.operatingLeaseLiabilities,
    preferredStock: marketData.preferredStock,
    noncontrollingInterest: marketData.noncontrollingInterest,
  };
}
