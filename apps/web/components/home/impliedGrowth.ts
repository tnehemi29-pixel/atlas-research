/**
 * Reverse DCF for the homepage's fictional sample company. Ten years of free
 * cash flow at a fixed margin, a Gordon terminal value, discounted at WACC.
 * Share count is calibrated so the starting price implies the starting
 * growth shown on the page. Illustration only: not used for real companies.
 */
export const SAMPLE_MODEL = {
  revenue: 48.2, // $B, latest fiscal year
  fcfMargin: 0.06,
  wacc: 0.085,
  terminalGrowth: 0.025,
  years: 10,
  startPrice: 112.4,
  startGrowth: 0.084,
  pastGrowth: 0.061,
};

function enterpriseValue(g: number, m = SAMPLE_MODEL): number {
  let pv = 0;
  let fcf = 0;
  for (let t = 1; t <= m.years; t++) {
    fcf = m.revenue * (1 + g) ** t * m.fcfMargin;
    pv += fcf / (1 + m.wacc) ** t;
  }
  const terminal = (fcf * (1 + m.terminalGrowth)) / (m.wacc - m.terminalGrowth);
  return pv + terminal / (1 + m.wacc) ** m.years;
}

const SHARES = enterpriseValue(SAMPLE_MODEL.startGrowth) / SAMPLE_MODEL.startPrice;

export function priceForGrowth(g: number): number {
  return enterpriseValue(g) / SHARES;
}

/** The yearly revenue growth a share price implies, by bisection. */
export function impliedGrowth(price: number): number {
  let lo = -0.2;
  let hi = 0.5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (priceForGrowth(mid) < price) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
