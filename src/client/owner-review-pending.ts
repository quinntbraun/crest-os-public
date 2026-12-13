import {customerUuid} from '../customer/customer-contract';

const key = 'crest.owner-review.pending.v1';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type ReviewReference = Readonly<{businessId:string; reviewEpoch:string; operationId:string}>;

// The owner can leave after a lost reply. Keep only the opaque reference,
// never a note, customer name, amount, CSV or credential.
export function reviewPending(storage:Store) {
  const read = (): ReviewReference | null => {
    const raw=storage.getItem(key);
    if (raw===null) return null;
    const [businessId,reviewEpoch,operationId,...extra]=raw.split('/');
    if (!customerUuid(businessId)||!customerUuid(reviewEpoch)||!customerUuid(operationId)||extra.length) {
      throw Error('OWNER_REVIEW_REFERENCE_REQUIRED');
    }
    return {businessId,reviewEpoch,operationId};
  };
  const encoded=({businessId,reviewEpoch,operationId}:ReviewReference)=>[businessId,reviewEpoch,operationId].join('/');
  function match(reference:ReviewReference) {
    const prior=read();
    if (!prior || encoded(prior)!==encoded(reference)) throw Error('OWNER_REVIEW_REFERENCE_CHANGED');
  }
  return {
    read,
    retain(reference:ReviewReference) {
      if (!Object.values(reference).every(customerUuid) || read()) throw Error('OWNER_REVIEW_PENDING');
      storage.setItem(key,encoded(reference));
      match(reference);
    },
    clear(reference:ReviewReference) {
      match(reference);
      storage.removeItem(key);
      if (read()) throw Error('OWNER_REVIEW_PENDING');
    },
  };
}
