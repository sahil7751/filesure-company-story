export type FinancialUnit = 'rupees' | 'lakhs' | 'crores';

export type FilingFormType =
  | 'Incorporation'
  | 'Accounts'
  | 'Annual return'
  | 'Share allotment'
  | 'Loan registered'
  | 'Director left'
  | 'Director joined'
  | 'Loan repaid';

export interface RawFilingBase {
  id: string;
  form: string;
  filed: string;
  financial_year: string | null;
}

export interface RawIncorporationFiling extends RawFilingBase {
  form: 'Incorporation';
  directors: string[];
  capital_inr: number;
}

export interface RawAccountsFiling extends RawFilingBase {
  form: 'Accounts';
  financial_year: string;
  unit: FinancialUnit | string;
  revenue: number | null;
  profit: number | null;
  note?: string;
}

export interface RawAnnualReturnFiling extends RawFilingBase {
  form: 'Annual return';
  financial_year: string;
  shareholders: number;
}

export interface RawShareAllotmentFiling extends RawFilingBase {
  form: 'Share allotment';
  shares: number;
  raised_inr: number;
}

export interface RawLoanRegisteredFiling extends RawFilingBase {
  form: 'Loan registered';
  lender: string;
  amount_inr: number;
}

export interface RawDirectorLeftFiling extends RawFilingBase {
  form: 'Director left';
  name: string;
}

export interface RawDirectorJoinedFiling extends RawFilingBase {
  form: 'Director joined';
  name: string;
}

export interface RawLoanRepaidFiling extends RawFilingBase {
  form: 'Loan repaid';
  lender: string;
  amount_inr: number;
}

export interface RawUnknownFiling extends RawFilingBase {
  [key: string]: unknown;
}

export type RawKnownFiling =
  | RawIncorporationFiling
  | RawAccountsFiling
  | RawAnnualReturnFiling
  | RawShareAllotmentFiling
  | RawLoanRegisteredFiling
  | RawDirectorLeftFiling
  | RawDirectorJoinedFiling
  | RawLoanRepaidFiling;

export type RawFiling = RawKnownFiling | RawUnknownFiling;

export interface RawDataset {
  note: string;
  company: string;
  filings: RawFiling[];
}

export type DateFormatKind = 'iso' | 'dmy-slash' | 'invalid' | 'missing';

export interface NormalizedDate {
  original: string;
  isoDate: string | null;
  format: DateFormatKind;
  isValid: boolean;
  timestampUtc: number | null;
  error: string | null;
}

export type RecordStatus = 'primary' | 'superseded' | 'duplicate' | 'invalid';

export interface NormalizedFilingBase {
  rowIndex: number;
  id: string;
  idSequenceNumber: number | null;
  form: string;
  filedOriginal: string;
  filedNormalized: NormalizedDate;
  financialYear: string | null;
  status: RecordStatus;
  statusReason: string | null;
  validationErrors: string[];
  raw: RawFiling;
}

export interface NormalizedAccountsRecord extends NormalizedFilingBase {
  form: 'Accounts';
  originalUnit: string | null;
  unitMultiplier: number | null;
  originalRevenue: number | null;
  originalProfit: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  isLossMaking: boolean;
  isRevised: boolean;
  revisionNote: string | null;
  daysAfterFyEnd: number | null;
}

export type NormalizedFiling = NormalizedAccountsRecord | NormalizedFilingBase;

export interface AnnualFinancialRow {
  financialYear: string;
  isMissing: boolean;
  record: NormalizedAccountsRecord | null;
  supersededRecords: NormalizedAccountsRecord[];
  duplicateRecords: NormalizedAccountsRecord[];
  revenueInr: number | null;
  profitInr: number | null;
  profitMarginPct: number | null;
  yoyRevenueChangeInr: number | null;
  yoyRevenueGrowthPct: number | null;
  yoyProfitChangeInr: number | null;
  yoyProfitGrowthPct: number | null;
  yoyComparisonBlockedReason: string | null;
  yoyProfitGrowthBlockedReason: string | null;
  isLossYear: boolean;
  isPartialFirstYear: boolean;
  annualReturnFilingId: string | null;
  annualReturnShareholders: number | null;
  anomalyIds: string[];
}

export type IssueSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type IssueVerification = 'confirmed' | 'suspicious' | 'contextual';

export type IssueCategory =
  | 'duplicate'
  | 'date-format'
  | 'revision'
  | 'missing-year'
  | 'unit-variation'
  | 'suspicious-movement'
  | 'chronology'
  | 'array-order'
  | 'filing-gap'
  | 'missing-value'
  | 'invalid-record'
  | 'business-event';

export interface DataQualityIssue {
  id: string;
  title: string;
  category: IssueCategory;
  severity: IssueSeverity;
  verification: IssueVerification;
  affectedFilingIds: string[];
  affectedRowIndices: number[];
  affectedFinancialYears: string[];
  originalValues: Record<string, unknown>;
  explanation: string;
  recommendedHandling: string;
}

export interface DirectorTenureEvent {
  filingId: string;
  dateIso: string | null;
  action: 'appointed_at_incorporation' | 'joined' | 'left';
  name: string;
}

export interface LoanSummaryEvent {
  filingId: string;
  form: 'Loan registered' | 'Loan repaid';
  filedOriginal: string;
  dateIso: string | null;
  lender: string;
  amountInr: number;
  idSequenceNumber: number | null;
}

export interface CapitalSummary {
  incorporationDateIso: string | null;
  initialCapitalInr: number | null;
  allotmentEvents: Array<{
    filingId: string;
    dateIso: string | null;
    shares: number;
    raisedInr: number;
    impliedPricePerShareInr: number | null;
  }>;
  totalRaisedFromAllotmentsInr: number;
}

export interface DatasetInventory {
  company: string;
  sourceNote: string;
  totalRawRecords: number;
  uniqueFilingIds: number;
  duplicateRecordCount: number;
  supersededRecordCount: number;
  invalidRecordCount: number;
  formCounts: Record<string, number>;
  accountsFinancialYearsPresent: string[];
  accountsFinancialYearsMissing: string[];
  annualReturnFinancialYearsPresent: string[];
  annualReturnFinancialYearsMissing: string[];
  negativeProfitYears: string[];
}

export interface CompanyDatasetSummary {
  inventory: DatasetInventory;
  normalizedFilings: NormalizedFiling[];
  chronologicalFilings: NormalizedFiling[];
  annualFinancials: AnnualFinancialRow[];
  issues: DataQualityIssue[];
  directorEvents: DirectorTenureEvent[];
  currentDirectors: string[];
  loanEvents: LoanSummaryEvent[];
  capital: CapitalSummary;
}
