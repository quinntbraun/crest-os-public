// Whole-book reads verify posted sources before returning a total. Keep the
// longer budget confined to these reads, with time for the final scope check,
// COMMIT, transport and browser receipt in that order.
const scans = new Set([
  'owner-activity',
  'owner-batch',
  'owner-today',
  'customer-statement',
  'opening-report-income',
  'opening-report-trial-balance',
  'opening-report-journal',
  'customer-funds-report',
  'receivable-aging',
]);
export function analyticalRead(route: string) {
  return scans.has(route);
}
export const analyticalLimits = Object.freeze({
  concurrent: 2,
  statementMs: 150_000,
  queryMs: 152_000,
  transactionMs: 160_000,
  connectionMs: 162_000,
  requestMs: 175_000,
  socketMs: 180_000,
  clientMs: 185_000,
});

// These actions can recheck all posted sources, even for a single cash
// count. They share the same two slots as reports. The final save computes
// the candidate and independently recomputes its evidence in PostgreSQL.
const closing = new Set([
  'period-close-workspace',
  'period-close-count-history',
  'period-close-count-save',
  'period-close-document-review-save',
  'period-close-duplicate-review-save',
  'close-work-review-history',
  'close-work-review-save',
  'period-closing-review',
  'period-closing-save',
]);
export const closingLimits = Object.freeze({
  ...analyticalLimits,
  transactionMs: 320_000,
  connectionMs: 322_000,
  requestMs: 335_000,
  socketMs: 340_000,
  clientMs: 345_000,
});
export function wholeBookLimits(route: string) {
  if (closing.has(route)) return closingLimits;
  return analyticalRead(route) ? analyticalLimits : null;
}
