import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';

export type BackupScope = 'complete' | 'scheduling';
export type RecoveryStatus = Readonly<{
  schemaVersion: 1;
  businessId: string;
  scope: BackupScope;
  checkedAt: string;
  failedWeek: number;
  unresolved: number;
  lastAttempt: Readonly<{ state: 'success' | 'failed' | 'uncertain'; finishedAt: string }> | null;
  lastComplete: Readonly<{
    snapshotAt: string;
    finishedAt: string;
    objects: string;
    daily: number;
    monthly: number;
    intraday: number;
    drillAt: string;
  }> | null;
}>;

function check(value: unknown): asserts value {
  if (!value) throw Error('RECOVERY_STATUS_UNAVAILABLE');
}
function instant(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length === 24 &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}
function count(value: unknown, maximum = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= maximum;
}

// Accept only the public, masked projection. Marker paths, key material,
// tool diagnostics and credentials have no place in this response.
export function parseRecoveryStatus(value: unknown, businessId: string): RecoveryStatus {
  check(
    exact(value, [
      'schemaVersion',
      'businessId',
      'scope',
      'checkedAt',
      'failedWeek',
      'unresolved',
      'lastAttempt',
      'lastComplete',
    ]) &&
      value.schemaVersion === 1 &&
      customerUuid(businessId) &&
      value.businessId === businessId &&
      (value.scope === 'scheduling' || value.scope === 'complete') &&
      instant(value.checkedAt) &&
      count(value.failedWeek) &&
      count(value.unresolved),
  );
  const { lastAttempt, lastComplete, checkedAt } = value;
  if (lastAttempt === null) check(lastComplete === null && value.failedWeek === 0 && value.unresolved === 0);
  else {
    check(
      exact(lastAttempt, ['state', 'finishedAt']) &&
        instant(lastAttempt.finishedAt) &&
        lastAttempt.finishedAt <= checkedAt &&
        ((lastAttempt.state === 'success' && lastComplete !== null) ||
          lastAttempt.state === 'failed' ||
          (lastAttempt.state === 'uncertain' && value.unresolved > 0)),
    );
    if (lastComplete !== null) {
      check(
        exact(lastComplete, [
          'snapshotAt',
          'finishedAt',
          'objects',
          'daily',
          'monthly',
          'intraday',
          'drillAt',
        ]) &&
          instant(lastComplete.snapshotAt) &&
          instant(lastComplete.finishedAt) &&
          instant(lastComplete.drillAt) &&
          lastComplete.snapshotAt <= lastComplete.finishedAt &&
          lastComplete.finishedAt <= lastAttempt.finishedAt &&
          lastComplete.drillAt <= lastComplete.finishedAt &&
          typeof lastComplete.objects === 'string' &&
          /^(0|[1-9][0-9]{0,18})$/.test(lastComplete.objects) &&
          BigInt(lastComplete.objects) <= 9223372036854775807n &&
          count(lastComplete.daily, 35) &&
          count(lastComplete.monthly, 15) &&
          count(lastComplete.intraday),
      );
      Object.freeze(lastComplete);
    }
    Object.freeze(lastAttempt);
  }
  return Object.freeze(value) as RecoveryStatus;
}
