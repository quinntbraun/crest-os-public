import { customerUuid, customerVersion } from '../customer/customer-contract.ts';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { unclassifiedSourceContext } from './unclassified-source-context.ts';
import { checkChoices } from './physical-money-input.ts';

export function physicalContext(input: Parameters<typeof unclassifiedSourceContext>[0]) {
  const successor = unclassifiedSourceContext(input);
  return successor?.profile === 'crest.physical-money-business.v1'||successor?.profile==='crest.settlement-close-business.v1' ? successor : undefined;
}
export function physicalKind(row: Row) {
  return row.kind === 'cash' || row.kind === 'checks';
}
export function physicalAccount(row: Row, account: Row) {
  return (
    row.provider_namespace === null &&
    row.account_id === account.id &&
    account.control_kind === row.kind &&
    account.account_type === 'asset' &&
    account.normal_side === 'debit' &&
    account.report_role === 'money' &&
    account.currency === 'USD' &&
    ((row.kind === 'cash' && row.ownership_scope === 'physical_business_cash' && account.code === '1010') ||
      (row.kind === 'checks' && row.ownership_scope === 'check_custody' && account.code === '1020'))
  );
}
export function provider(row: Row) {
  return physicalKind(row) ? 'physical_' + row.kind : row.provider_namespace;
}
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('DEPOSIT_CHECK_SOURCE_REQUIRED');
}

export function indexDepositItems(business: string, links: readonly Row[]) {
  const grouped = new Map<string, Row[]>();
  for (const row of links) {
    check(
      row.business_id === business &&
        customerUuid(row.leg_id) &&
        customerVersion(row.sequence) &&
        BigInt(row.sequence) <= 100n &&
        (row.payment_id === null) !== (row.opening_component_id === null),
    );
    const batch = grouped.get(row.leg_id);
    if (batch) batch.push(row);
    else grouped.set(row.leg_id, [row]);
  }
  const choices = new Map<string, ReturnType<typeof checkChoices>>();
  for (const [leg, rows] of grouped) {
    rows.sort((a, b) => Number(a.sequence) - Number(b.sequence));
    choices.set(
      leg,
      checkChoices(
        rows.map((row, index) => {
          check(row.sequence === String(index + 1));
          return {
            source: row.payment_id === null ? 'opening' : 'receipt',
            id: row.payment_id ?? row.opening_component_id,
          };
        }),
      ),
    );
  }
  return choices;
}
