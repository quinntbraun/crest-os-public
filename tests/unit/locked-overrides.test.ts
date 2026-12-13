import { expect, it } from 'vitest';
import { verifyLockedOverrides } from '../../scripts/locked-overrides.mjs';
const packages = {
  'node_modules/reports': { dependencies: { archive: '^1' } },
  'node_modules/archive': { version: '1.0.0', dependencies: { matcher: '^1', reports: '^1' } },
  'node_modules/matcher': { version: '2.0.0' },
  'node_modules/other': { version: '1.0.0' },
};
const scoped = { reports: { matcher: '2.0.0' } };
it('verifies a hoisted transitive override and follows cycles only once', () => {
  expect(() => verifyLockedOverrides(scoped, packages)).not.toThrow();
  expect(() => verifyLockedOverrides({ reports: { other: '1.0.0' } }, packages)).toThrow(/Unused/);
  expect(() => verifyLockedOverrides({ missing: { matcher: '2.0.0' } }, packages)).toThrow(/scope/);
});
it('checks the nearest locked copy and every applicable global copy', () => {
  const nested = { ...packages, 'node_modules/archive/node_modules/matcher': { version: '1.2.0' } };
  expect(() => verifyLockedOverrides(scoped, nested)).toThrow(/differs/);
  expect(() => verifyLockedOverrides({ matcher: '2.0.0' }, nested)).toThrow(/differs/);
  expect(() => verifyLockedOverrides({ reports: { matcher: '1.2.0' } }, nested)).not.toThrow();
});
it('rejects ranges, malformed names and empty scopes', () => {
  for (const overrides of [
    { reports: { matcher: '^2.0.0' } },
    { reports: {} },
    { reports: { '../matcher': '2.0.0' } },
    { matcher: '*' },
    { reports: [] },
  ])
    expect(() => verifyLockedOverrides(overrides, packages)).toThrow();
});
