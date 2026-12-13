import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';

export function physicalValue(value: unknown): asserts value {
  if (!value) throw Error('PHYSICAL_MONEY_INPUT_REQUIRED');
}

export function physicalText(text: unknown, maximum = 180): text is string {
  return (
    typeof text === 'string' &&
    text.length > 0 &&
    text.trim() === text &&
    [...text].length <= maximum &&
    !/\p{Cc}/u.test(text)
  );
}

// A check number belongs to the customer and drawee. A local payment ID
// identifies this one custody record and is never sent to a processor.
export function checkIdentity(paymentId: string, receivedOn: string, value: unknown) {
  physicalValue(
    customerUuid(paymentId) &&
      customerDate(receivedOn) &&
      exact(value, ['payer', 'bank', 'number', 'datedOn', 'reference']) &&
      physicalText(value.payer) &&
      physicalText(value.bank) &&
      physicalText(value.number, 40) &&
      customerDate(value.datedOn) &&
      value.datedOn >= '1900-01-01' &&
      value.datedOn <= receivedOn &&
      physicalText(value.reference),
  );
  const rawReference = JSON.stringify({
    payer: value.payer,
    bank: value.bank,
    number: value.number,
    datedOn: value.datedOn,
    reference: value.reference,
  });
  physicalValue([...rawReference].length <= 1000);
  return Object.freeze({ namespace: 'held_check_v1', id: paymentId, rawReference });
}

export type CheckChoice = Readonly<{ source: 'receipt' | 'opening'; id: string }>;
export function checkChoices(value: unknown): readonly CheckChoice[] {
  physicalValue(Array.isArray(value) && value.length > 0 && value.length <= 100);
  const seen = new Set<string>();
  return Object.freeze(
    value.map((item) => {
      physicalValue(
        exact(item, ['source', 'id']) &&
          customerUuid(item.id) &&
          !seen.has(item.id) &&
          (item.source === 'receipt' || item.source === 'opening'),
      );
      seen.add(item.id);
      return Object.freeze({ id: item.id, source: item.source });
    }),
  );
}
export function selectedChecks(value: unknown) {
  if (value !== null && typeof value === 'object' && 'checkItems' in value)
    return { checkItems: checkChoices(value.checkItems) };
  return {};
}

export function sameChecks(
  left: readonly CheckChoice[] | undefined,
  right: readonly CheckChoice[] | undefined,
) {
  if (!left || !right) return left === right;
  return (
    left.length === right.length &&
    left.every(({ source, id }, i) => source === right[i]?.source && id === right[i]?.id)
  );
}

export function physicalEvidence(legId: string, side: 'out' | 'in', reference: string, confirmation: string) {
  physicalValue(customerUuid(legId) && physicalText(reference, 1000) && physicalText(confirmation, 1000));
  return { namespace: 'physical_' + side + '_v1', id: legId, rawReference: reference, confirmation };
}
