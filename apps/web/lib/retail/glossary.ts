/** Plain-language lessons used across Atlas Retail: the inline "?" tips show
 * `short` (and `more`); the Learn page shows the whole lesson. Every worked
 * example is recomputed with the shared engine functions in
 * `glossary.test.ts`, so a number here can't silently drift from the code. */
export interface GlossaryEntry {
  term: string;
  short: string;
  more?: string;
  /** A small worked example with round numbers. */
  example?: string;
  /** The most common way the number misleads. */
  watchOut?: string;
}

export const GLOSSARY = {
  // Reading the accounts
  revenue: {
    term: 'Revenue',
    short: 'Total sales in a year, before any costs. Also called the top line.',
    watchOut:
      'Revenue says nothing about profit. A company can grow sales quickly and still lose money on each one.',
  },
  revenueGrowth: {
    term: 'Revenue growth',
    short: 'How much sales changed compared with the year before, as a percentage.',
    example: 'Sales of $200M last year and $230M this year: growth is 30 ÷ 200 = 15%.',
    watchOut:
      'One year can be distorted by an acquisition, a price spike or a 53-week year. Look at several years.',
  },
  revenueCagr: {
    term: 'Revenue growth per year (CAGR)',
    short:
      'The steady yearly growth rate that takes revenue from the first year of a period to the last.',
    more: 'CAGR stands for compound annual growth rate. It smooths out good and bad years into one number.',
    example:
      'Revenue goes from $100M to $121M over two years. Whether that was +21% then 0%, or +10% twice, the CAGR is 10% a year, because 100 × 1.10 × 1.10 = 121.',
  },
  grossMargin: {
    term: 'Gross margin',
    short: 'Revenue minus the direct cost of the goods or services sold, as a share of revenue.',
    example: 'Revenue $100M, cost of goods $60M: gross profit $40M, gross margin 40%.',
    watchOut:
      'Low gross margins are normal for retailers and distributors. Compare within an industry, not across industries.',
  },
  operatingMargin: {
    term: 'Operating margin',
    short:
      'Operating income as a share of revenue: how much of each sales dollar is left after running the business.',
    more: 'Operating income is before interest and tax, so it compares companies with different debt levels fairly.',
    example: 'Revenue $100M, operating income $12M: operating margin 12%.',
  },
  netMargin: {
    term: 'Net margin',
    short: 'Net income as a share of revenue: profit after every cost, interest and tax.',
    example: 'Net income $8M on revenue $100M: net margin 8%.',
  },
  netIncome: {
    term: 'Net income',
    short: 'Profit after every expense, interest and tax: what the accounts say was earned.',
    watchOut:
      'It includes non-cash items and one-offs such as write-downs or asset sales, so it can differ a lot from cash generated.',
  },
  operatingCashFlow: {
    term: 'Operating cash flow',
    short:
      'Cash that came in from running the business during the year, from the cash-flow statement.',
    more: 'It starts from net income, adds back non-cash costs such as depreciation, and adjusts for cash tied up in stock and unpaid bills.',
  },
  capex: {
    term: 'Capital spending (capex)',
    short: 'Cash spent on long-lasting assets such as buildings, stores, machines and software.',
  },
  freeCashFlow: {
    term: 'Free cash flow',
    short: 'Cash from running the business minus spending on equipment and buildings.',
    more: 'On the overview and financials pages this is operating cash flow minus capex, straight from the filings. The valuation uses a version before interest payments: after-tax operating profit, plus depreciation, minus capex, minus extra cash tied up in working capital.',
    example:
      'Costco, fiscal 2024: operating cash flow $11.34B minus capex $4.71B gives free cash flow of $6.63B.',
  },
  totalDebt: {
    term: 'Total debt',
    short: 'Short-term and long-term borrowings on the balance sheet.',
  },
  cash: {
    term: 'Cash',
    short: 'Cash and cash equivalents on the balance sheet: money the company can use quickly.',
  },
  netDebt: {
    term: 'Net debt',
    short: 'Borrowings minus cash. Negative means the company holds more cash than debt.',
    example: 'Debt $50M and cash $20M: net debt $30M. Debt $10M and cash $25M: net debt −$15M.',
  },
  debtToEbitda: {
    term: 'Debt to EBITDA',
    short:
      'Total debt divided by operating earnings before depreciation and amortization (EBITDA): roughly how many years of earnings it would take to repay the debt.',
    example: 'Debt $300M, EBITDA $100M: 3.0×.',
    watchOut: 'Lenders often get cautious above about 3×, but stable businesses can carry more.',
  },

  // Valuation
  dcf: {
    term: 'Discounted cash flow (DCF)',
    short:
      'Values a business as the cash it is expected to produce in future, converted into today’s money.',
    more: 'Atlas forecasts free cash flow for five years, estimates what the business is worth after that (the terminal value), and discounts everything back to today at the discount rate. Each year’s cash is discounted as if it arrives at the end of that year.',
    example: 'At a 10% discount rate, $110 received in one year is worth 110 ÷ 1.10 = $100 today.',
  },
  intrinsicValue: {
    term: 'Estimated value per share',
    short:
      'What a share is worth according to a model of the business, as opposed to its market price.',
    more: 'It depends entirely on the assumptions. That is why Atlas shows a range and lets you change them.',
    watchOut: 'It is an estimate, not a forecast of where the price will go.',
  },
  upside: {
    term: 'Upside or downside',
    short: 'How far the estimated value is above or below today’s share price.',
    example: 'Estimated value $60, price $50: 60 ÷ 50 − 1 = +20%. Estimated value $40: −20%.',
  },
  scenarios: {
    term: 'Bear, base and bull cases',
    short: 'Three versions of the same model with gloomier, central and brighter assumptions.',
    more: 'Bear takes 3 points off revenue growth and 2 points off operating margin and adds 1.5 points to the equity risk premium. Bull adds 3 points to growth and 2 to margin and takes 1 point off the premium. The base case uses Atlas’s defaults or your slider settings.',
    watchOut:
      'The range shows how much the answer depends on assumptions. It is not a probability.',
  },
  wacc: {
    term: 'Discount rate (WACC)',
    short:
      'The yearly return investors expect for the risk they take. Future cash is divided by it to get today’s value.',
    more: 'WACC (weighted average cost of capital) blends the cost of equity with the after-tax cost of debt, weighted by how much of each the company uses. A higher rate means a lower value. When you move the discount-rate slider, Atlas changes the equity risk premium to reach your rate and keeps the other inputs as shown.',
    example:
      'Equity is 80% of funding at 9%, debt is 20% at 4% after tax: 0.8 × 9% + 0.2 × 4% = 8.0%.',
  },
  riskFreeRate: {
    term: 'Risk-free rate',
    short:
      'The return on an investment treated as having no default risk, usually long-term US Treasury bonds.',
    more: 'Atlas uses a fixed 4.5% by default. It is not updated daily from bond markets.',
  },
  equityRiskPremium: {
    term: 'Equity risk premium',
    short: 'The extra yearly return investors expect for owning shares instead of risk-free bonds.',
    more: 'Atlas starts at 5%. Aswath Damodaran’s widely used estimate of the US premium, published each year, has mostly sat between about 4% and 6% over the past decade.',
  },
  beta: {
    term: 'Beta',
    short:
      'How much a stock has tended to move with the market. 1.0 moves with it; above 1 swings more.',
    more: 'Without a market-data source, Atlas uses a beta of 1.0 and labels it as a default.',
  },
  costOfEquity: {
    term: 'Cost of equity',
    short:
      'The return shareholders expect: risk-free rate plus beta times the equity risk premium.',
    example: 'Risk-free 4.5%, beta 1.2, premium 5%: 4.5% + 1.2 × 5% = 10.5%.',
  },
  costOfDebt: {
    term: 'Cost of debt after tax',
    short:
      'The interest rate the company pays on its borrowings, reduced because interest is tax-deductible.',
    example: 'Interest rate 6% and tax rate 21%: 6% × (1 − 0.21) = 4.74%.',
  },
  terminalGrowth: {
    term: 'Long-run growth',
    short: 'How fast cash flow is assumed to grow every year forever after the forecast ends.',
    more: 'Usually set close to long-run inflation or economic growth (2–3%). Atlas starts at 2.5%. Small changes move the value a lot, because it covers every year after the forecast.',
    watchOut:
      'It must stay below the discount rate, or the formula breaks. Rates above about 4% assume the company outgrows the economy forever.',
  },
  terminalValue: {
    term: 'Terminal value',
    short:
      'What the business is worth at the end of the forecast, covering all later years in one number.',
    more: 'Atlas uses next year’s cash flow divided by the discount rate minus long-run growth.',
    example:
      'Final-year cash flow $100M, long-run growth 2.5%, discount rate 9%: 100 × 1.025 ÷ (0.09 − 0.025) ≈ $1,577M. Raise growth to 3% and it becomes 103 ÷ 0.06 ≈ $1,717M, about 9% more.',
    watchOut:
      'It is often more than half of the total value, so the long-run growth and discount rate matter more than any single forecast year.',
  },
  equityBridge: {
    term: 'From business value to share price',
    short:
      'The whole business is worth the enterprise value. Shareholders get what is left after lenders and other claims, plus the cash.',
    example:
      'Enterprise value $10B, debt $2B, cash $0.5B: value to shareholders $8.5B. With 100M shares, that is $85 a share.',
  },
  sensitivity: {
    term: 'Sensitivity',
    short: 'How much the value changes when one assumption moves a little.',
    more: 'The grid reruns the full model for each pair of discount rate and long-run growth.',
  },
  reverseDcf: {
    term: 'What you have to believe',
    short:
      'Works the valuation backwards: which growth, margin or discount rate would make today’s price exactly fair.',
    more: 'Atlas changes one assumption at a time, holding the rest at the base case, until the model’s price matches the market price. Each answer comes with a check that reruns the model, so you can confirm it.',
    watchOut:
      'Each answer holds the other assumptions fixed. In reality several things usually change at once.',
  },

  // Comparing companies
  marketCap: {
    term: 'Market cap',
    short: 'Share price times the number of shares: what the stock market values the equity at.',
    example: 'Price $50 and 100M shares: market cap $5B.',
  },
  comps: {
    term: 'Comparable companies',
    short:
      'Values a company by the multiples (like price to earnings) that similar companies trade at.',
    watchOut: 'No two companies are the same. A cheap multiple can reflect a real problem.',
  },
  peRatio: {
    term: 'P/E (price to earnings)',
    short:
      'Share price divided by earnings per share: how many years of current profit the price pays for.',
    example: 'Price $50, earnings per share $2.50: P/E of 20×.',
    watchOut: 'Not meaningful when earnings are negative or unusually low for one year.',
  },
  evToEbitda: {
    term: 'EV/EBITDA',
    short:
      'Enterprise value divided by operating earnings before depreciation. A common way to compare how expensive companies are.',
    more: 'Enterprise value is market cap plus net debt, so it compares companies regardless of how they are financed.',
    example:
      'Market cap $5B plus net debt $1B gives enterprise value $6B. With EBITDA of $600M: 10×.',
  },
  evToSales: {
    term: 'EV/Sales',
    short:
      'Enterprise value divided by revenue. Useful when a company has little or no profit yet.',
    example: 'Enterprise value $6B and revenue $3B: 2×.',
  },
} satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;

/** Order and grouping on the Learn page. Every key appears exactly once
 * (enforced by a test). */
export const LESSON_GROUPS: Array<{ title: string; intro: string; keys: GlossaryKey[] }> = [
  {
    title: 'Reading the accounts',
    intro:
      'The reported numbers every valuation starts from. They come from the company’s SEC filings.',
    keys: [
      'revenue',
      'revenueGrowth',
      'revenueCagr',
      'grossMargin',
      'operatingMargin',
      'netMargin',
      'netIncome',
      'operatingCashFlow',
      'capex',
      'freeCashFlow',
      'totalDebt',
      'cash',
      'netDebt',
      'debtToEbitda',
    ],
  },
  {
    title: 'Valuing a company',
    intro: 'How Atlas turns those numbers into an estimated value per share, step by step.',
    keys: [
      'dcf',
      'wacc',
      'riskFreeRate',
      'beta',
      'equityRiskPremium',
      'costOfEquity',
      'costOfDebt',
      'terminalGrowth',
      'terminalValue',
      'equityBridge',
      'intrinsicValue',
      'upside',
      'scenarios',
      'sensitivity',
      'reverseDcf',
    ],
  },
  {
    title: 'Comparing companies',
    intro: 'Multiples put companies of different sizes on the same scale.',
    keys: ['marketCap', 'comps', 'peRatio', 'evToEbitda', 'evToSales'],
  },
];

export function lessonHref(key: GlossaryKey): string {
  return `/retail/learn#${key}`;
}
