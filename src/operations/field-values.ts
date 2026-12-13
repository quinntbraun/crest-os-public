import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
export { uuid, exact };
export function check(ok: unknown): asserts ok {
  if (!ok) throw Error('OWNER_RECORD_INVALID');
}
export function integer(n: unknown, max = 2147483647, min = 1): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
}
export function oneOf<T extends string>(v: unknown, values: readonly T[]): v is T {
  return typeof v === 'string' && values.some((x) => x === v);
}
export const optionalId = (v: unknown): v is null | string => v === null || uuid(v);
export function note(v: unknown, max: number): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= max * 2 &&
    [...v].length <= max &&
    v === v.trim() &&
    !/\p{Cc}|[\ud800-\udfff]/u.test(v)
  );
}
export const optionalNote = (v: unknown, max: number): v is null | string => v === null || note(v, max);
export const hash = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
// Database timestamps use UTC and up to six fractional digits.
export function instant(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(v))
    return false;
  const date = new Date(v);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 19) === v.slice(0, 19);
}
export const micros = (v: string) =>
  BigInt(Date.parse(v)) * 1000n + BigInt((v.split('.')[1]?.match(/^\d+/)?.[0] ?? '').padEnd(6, '0').slice(3));
