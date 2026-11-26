// REQ-99/100: whitelist staff criteria; keep student requests pagination-only.
export const FINANCIAL_RECORD_STATUSES = Object.freeze([
  'PENDING',
  'PAID_ACTIVATION_PENDING',
  'PAID',
  'REFUNDED',
  'FAILED',
  'CANCELLED',
  'OUTSTANDING',
]);
export const FINANCIAL_SETTLEMENT_OPTIONS = Object.freeze(['PAY_NOW', 'NEXT_INSTALLMENT']);
export function staffFinancialParams(page, filters = {}) {
  const params = { page, limit: 20 };
  for (const key of ['search', 'settlementOption', 'status', 'fromDate', 'toDate']) {
    const value = filters[key]?.trim();
    if (value) params[key] = value;
  }
  return params;
}
