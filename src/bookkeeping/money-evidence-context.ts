import { exactCustomerObject as exact } from '../customer/customer-contract.ts';

// Old P33 and P35 receipts bind the full prior identity history. New receipts
// bind the index-based check explicitly. An empty list is not a substitute for
// an older snapshot and an unknown policy can never opt out of verification.
export const indexedIdentityCheck = 'unique_economic_key.v1';
const base = [
  'businessId',
  'recoveryEpoch',
  'ownerActorId',
  'businessOn',
  'sourceSha256',
  'period',
  'channel',
  'clearingMapping',
];
export function moneyEvidenceContext(value: unknown, compact = false): value is Record<string, unknown> {
  const key = compact ? 'externalEvidenceCount' : 'externalEvidence';
  const indexed = !!value && typeof value === 'object' && Object.hasOwn(value, 'identityCheck');
  if (!exact(value, indexed ? [...base, key, 'identityCheck'] : [...base, key])) return false;
  if (indexed && value.identityCheck !== indexedIdentityCheck) return false;
  const count = compact ? value[key] : Array.isArray(value[key]) ? value[key].length : null;
  return (
    typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 && count <= (indexed ? 0 : 10000)
  );
}
