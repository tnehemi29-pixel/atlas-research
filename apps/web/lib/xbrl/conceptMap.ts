import type { ConceptFieldDef } from './types';

/**
 * The normalization dictionary: standardized Atlas Research field -> the
 * XBRL us-gaap tags that might carry it, in priority order. The first
 * candidate with data for a given period wins for that period; a lower-
 * priority tag only fills periods the higher-priority one doesn't cover
 * (e.g. a company that switched tags after an ASC 606 transition).
 *
 * Verified against real SEC data for two structurally different filers:
 * Apple (RevenueFromContractWithCustomerExcludingAssessedTax, CostOfRevenue-
 * style tags, Inventory present) and JPMorgan Chase (no CostOfRevenue/
 * Inventory tags at all — banks don't report them — but Revenues,
 * NetIncomeLoss, Assets/Liabilities/StockholdersEquity present). A field
 * with no matching tag for a company resolves to null, never a guess.
 */
export const INCOME_STATEMENT_FIELDS: ConceptFieldDef[] = [
  {
    field: 'revenue',
    statementType: 'income',
    unit: 'USD',
    candidates: [
      'RevenueFromContractWithCustomerExcludingAssessedTax',
      'RevenueFromContractWithCustomerIncludingAssessedTax',
      'Revenues',
      'SalesRevenueNet',
      'SalesRevenueGoodsNet',
      // Banks and brokers (e.g. Morgan Stanley) report only this total.
      'RevenuesNetOfInterestExpense',
    ],
  },
  {
    field: 'costOfRevenue',
    statementType: 'income',
    unit: 'USD',
    candidates: [
      'CostOfRevenue',
      'CostOfGoodsAndServicesSold',
      'CostOfGoodsSold',
      'CostOfServices',
    ],
  },
  { field: 'grossProfit', statementType: 'income', unit: 'USD', candidates: ['GrossProfit'] },
  {
    field: 'operatingExpenses',
    statementType: 'income',
    unit: 'USD',
    candidates: ['OperatingExpenses', 'CostsAndExpenses'],
  },
  {
    field: 'operatingIncome',
    statementType: 'income',
    unit: 'USD',
    candidates: ['OperatingIncomeLoss'],
  },
  {
    field: 'interestExpense',
    statementType: 'income',
    unit: 'USD',
    // Many large filers (Alphabet, NVIDIA, Tesla, Micron) moved to the
    // nonoperating tag; it is the same income-statement line.
    candidates: ['InterestExpense', 'InterestExpenseDebt', 'InterestExpenseNonoperating'],
  },
  {
    field: 'pretaxIncome',
    statementType: 'income',
    unit: 'USD',
    candidates: [
      'IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest',
      'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments',
      'IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic',
    ],
  },
  {
    field: 'incomeTax',
    statementType: 'income',
    unit: 'USD',
    candidates: ['IncomeTaxExpenseBenefit'],
  },
  {
    field: 'netIncome',
    statementType: 'income',
    unit: 'USD',
    candidates: ['NetIncomeLoss', 'ProfitLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic'],
  },
  {
    field: 'eps',
    statementType: 'income',
    unit: 'USD/shares',
    candidates: ['EarningsPerShareBasic'],
  },
  {
    field: 'dilutedEps',
    statementType: 'income',
    unit: 'USD/shares',
    candidates: ['EarningsPerShareDiluted'],
  },
  {
    field: 'basicSharesOutstanding',
    statementType: 'income',
    unit: 'shares',
    candidates: ['WeightedAverageNumberOfSharesOutstandingBasic'],
  },
  {
    field: 'dilutedSharesOutstanding',
    statementType: 'income',
    unit: 'shares',
    candidates: ['WeightedAverageNumberOfDilutedSharesOutstanding'],
  },
];

export const BALANCE_SHEET_FIELDS: ConceptFieldDef[] = [
  {
    field: 'cashAndEquivalents',
    statementType: 'balance',
    unit: 'USD',
    candidates: [
      'CashAndCashEquivalentsAtCarryingValue',
      'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
    ],
  },
  {
    field: 'shortTermInvestments',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['ShortTermInvestments', 'MarketableSecuritiesCurrent'],
  },
  {
    field: 'accountsReceivable',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['AccountsReceivableNetCurrent', 'ReceivablesNetCurrent'],
  },
  { field: 'inventory', statementType: 'balance', unit: 'USD', candidates: ['InventoryNet'] },
  {
    field: 'totalCurrentAssets',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['AssetsCurrent'],
  },
  {
    field: 'ppe',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['PropertyPlantAndEquipmentNet'],
  },
  { field: 'goodwill', statementType: 'balance', unit: 'USD', candidates: ['Goodwill'] },
  {
    field: 'intangibleAssets',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['FiniteLivedIntangibleAssetsNet', 'IntangibleAssetsNetExcludingGoodwill'],
  },
  { field: 'totalAssets', statementType: 'balance', unit: 'USD', candidates: ['Assets'] },
  {
    field: 'accountsPayable',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['AccountsPayableCurrent', 'AccountsPayableTradeCurrent'],
  },
  {
    field: 'shortTermDebt',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['ShortTermBorrowings', 'DebtCurrent', 'LongTermDebtCurrent'],
  },
  {
    field: 'longTermDebt',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['LongTermDebtNoncurrent', 'LongTermDebt'],
  },
  {
    field: 'totalCurrentLiabilities',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['LiabilitiesCurrent'],
  },
  { field: 'totalLiabilities', statementType: 'balance', unit: 'USD', candidates: ['Liabilities'] },
  {
    field: 'stockholdersEquity',
    statementType: 'balance',
    unit: 'USD',
    candidates: [
      'StockholdersEquity',
      'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
    ],
  },
  // Equity-bridge items (see lib/valuation/equityBridge.ts). A missing tag
  // means "not reported" and is shown as such, never silently as zero.
  {
    field: 'equityMethodInvestments',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['EquityMethodInvestments'],
  },
  {
    field: 'operatingLeaseLiabilities',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['OperatingLeaseLiability'],
  },
  {
    field: 'financeLeaseLiabilities',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['FinanceLeaseLiability'],
  },
  {
    field: 'preferredStock',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['PreferredStockValue', 'PreferredStockValueOutstanding'],
  },
  {
    field: 'noncontrollingInterest',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['MinorityInterest'],
  },
];

/**
 * Fields without a column of their own: parts of a total the filer doesn't tag
 * (many filers tag only the current and noncurrent lease liability), and
 * figures only the reconciliation checks read. Stored as raw facts.
 */
export const DERIVATION_COMPONENT_FIELDS: ConceptFieldDef[] = [
  {
    field: 'operatingLeaseLiabilityCurrent',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['OperatingLeaseLiabilityCurrent'],
  },
  {
    field: 'operatingLeaseLiabilityNoncurrent',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['OperatingLeaseLiabilityNoncurrent'],
  },
  {
    field: 'financeLeaseLiabilityCurrent',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['FinanceLeaseLiabilityCurrent'],
  },
  {
    field: 'financeLeaseLiabilityNoncurrent',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['FinanceLeaseLiabilityNoncurrent'],
  },
  // The cash-flow statement explains the change in this total, restricted
  // cash included, not in the balance sheet's cash line.
  {
    field: 'cashIncludingRestricted',
    statementType: 'balance',
    unit: 'USD',
    candidates: [
      'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
      'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations',
    ],
  },
  {
    field: 'exchangeRateEffectOnCash',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'EffectOfExchangeRateOnCashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents',
      'EffectOfExchangeRateOnCashCashEquivalentsRestrictedCashAndRestrictedCashEquivalentsIncludingDisposalGroupAndDiscontinuedOperations',
      'EffectOfExchangeRateOnCashAndCashEquivalents',
    ],
  },
  {
    field: 'totalEquityIncludingNoncontrolling',
    statementType: 'balance',
    unit: 'USD',
    candidates: ['StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  },
  {
    field: 'temporaryEquity',
    statementType: 'balance',
    unit: 'USD',
    candidates: [
      'TemporaryEquityCarryingAmountIncludingPortionAttributableToNoncontrollingInterests',
      'RedeemableNoncontrollingInterestEquityCarryingAmount',
      'TemporaryEquityCarryingAmountAttributableToParent',
    ],
  },
];

export const CASH_FLOW_FIELDS: ConceptFieldDef[] = [
  {
    field: 'operatingCashFlow',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'NetCashProvidedByUsedInOperatingActivities',
      'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
    ],
  },
  {
    field: 'capex',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'PaymentsToAcquirePropertyPlantAndEquipment',
      'PaymentsForCapitalImprovements',
      'PaymentsToAcquireProductiveAssets',
    ],
  },
  {
    field: 'investingCashFlow',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'NetCashProvidedByUsedInInvestingActivities',
      'NetCashProvidedByUsedInInvestingActivitiesContinuingOperations',
    ],
  },
  {
    field: 'financingCashFlow',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'NetCashProvidedByUsedInFinancingActivities',
      'NetCashProvidedByUsedInFinancingActivitiesContinuingOperations',
    ],
  },
  {
    field: 'depreciationAmortization',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: [
      'DepreciationDepletionAndAmortization',
      'DepreciationAmortizationAndAccretionNet',
      'DepreciationAndAmortization',
      'Depreciation',
    ],
  },
  {
    field: 'stockBasedCompensation',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: ['ShareBasedCompensation'],
  },
  {
    field: 'changeInWorkingCapital',
    statementType: 'cashflow',
    unit: 'USD',
    candidates: ['IncreaseDecreaseInOperatingCapital'],
  },
];

export const ALL_CONCEPT_FIELDS: ConceptFieldDef[] = [
  ...INCOME_STATEMENT_FIELDS,
  ...BALANCE_SHEET_FIELDS,
  ...CASH_FLOW_FIELDS,
  ...DERIVATION_COMPONENT_FIELDS,
];
