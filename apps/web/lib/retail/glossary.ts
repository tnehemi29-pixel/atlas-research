/** Plain-language definitions used across Atlas Retail (inline "?" tips and
 * the Learn page). Kept short: one idea per term. */
export interface GlossaryEntry {
  term: string;
  short: string;
  more?: string;
}

export const GLOSSARY = {
  dcf: {
    term: 'Discounted cash flow (DCF)',
    short:
      'Values a business as the cash it is expected to produce in future, converted into today’s money.',
    more: 'Atlas forecasts free cash flow for a few years, estimates what the business is worth after that (the terminal value), and discounts everything back to today at the discount rate.',
  },
  intrinsicValue: {
    term: 'Intrinsic value',
    short:
      'What a share is worth according to a model of the business, as opposed to its market price.',
    more: 'It depends entirely on the assumptions. That is why Atlas shows a range and lets you change them.',
  },
  wacc: {
    term: 'Discount rate (WACC)',
    short:
      'The yearly return investors expect for the risk they take. Future cash is divided by it to get today’s value.',
    more: 'WACC blends what shareholders expect (based on the risk-free rate, the market premium and the stock’s beta) with the after-tax cost of the company’s debt, weighted by how much of each the company uses. A higher rate means a lower value.',
  },
  terminalGrowth: {
    term: 'Terminal growth',
    short: 'How fast cash flow is assumed to grow every year forever after the forecast ends.',
    more: 'Usually set close to long-run inflation or economic growth (2–3%). Small changes move the value a lot, because it covers every year after the forecast.',
  },
  terminalValue: {
    term: 'Terminal value',
    short:
      'What the business is worth at the end of the forecast, covering all later years in one number.',
  },
  freeCashFlow: {
    term: 'Free cash flow',
    short: 'Cash from running the business minus spending on equipment and buildings.',
  },
  operatingMargin: {
    term: 'Operating margin',
    short:
      'Operating income as a share of revenue: how much of each sales dollar is left after running the business.',
  },
  beta: {
    term: 'Beta',
    short:
      'How much a stock has tended to move with the market. 1.0 moves with it; above 1 swings more.',
  },
  equityBridge: {
    term: 'Enterprise value to equity value',
    short:
      'The whole business is worth the enterprise value. Shareholders get what is left after lenders and other claims, plus the cash.',
  },
  comps: {
    term: 'Comparable companies',
    short:
      'Values a company by the multiples (like price to earnings) that similar companies trade at.',
  },
  evToEbitda: {
    term: 'EV/EBITDA',
    short:
      'Enterprise value divided by operating earnings before depreciation. A common way to compare how expensive companies are.',
  },
  reverseDcf: {
    term: 'What you have to believe',
    short:
      'Works the valuation backwards: which growth, margin or discount rate would make today’s price exactly fair.',
    more: 'Atlas changes one assumption at a time, holding the rest at the base case, until the model’s price matches the market price.',
  },
  sensitivity: {
    term: 'Sensitivity',
    short: 'How much the value changes when one assumption moves a little.',
  },
} satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;
