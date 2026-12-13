// Each edition uses the same transport with an exact, versioned table inventory.
// This identifies the transport only. Authority still requires the exact
// registered history, release digest and matching export generation.
export const volumeCounts = Object.freeze({ 178: 233, 179: 233, 180: 241, 181: 242, 182: 243, 183: 244, 184: 246 });
export type VolumeEdition = keyof typeof volumeCounts;
export function isVolumeEdition(schema: unknown): schema is VolumeEdition {
  return typeof schema === 'number' && Object.hasOwn(volumeCounts, schema);
}
export function includesFieldRecords(schema: unknown) {
  return isVolumeEdition(schema) && schema >= 180;
}
