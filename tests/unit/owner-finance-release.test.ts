import { readFileSync } from 'node:fs';
import { it, expect, vi } from 'vitest';
import {
  financeEdition,
  isOwnerFinanceBuild,
  syntheticOwnerFinance,
} from '../../src/server/owner-finance-release';
import { fieldService180SourceProfile as profile } from '../../src/tooling/field-service180-identity';
import { registeredPeriodClosingRuntimeBuild } from '../../src/bookkeeping/period-closing-runtime-build';
import { financeRuntimeFeatureNames } from '../../src/bookkeeping/finance-runtime-configuration';

vi.mock('server-only', () => ({}));
const web = 'postgres://web:synthetic@127.0.0.1/crest_test';
const registry = JSON.parse(readFileSync('supabase/migration-checksums.json', 'utf8'));
const migrationIdentity = registry.migrations
  .slice(0, 180)
  .map(({ version, file }: { version: string; file: string }) => ({ version, name: file.slice(15, -4) }));
const current = {
  sourceSchemaVersion: 180,
  migrationRegistrySha256: profile.migrationRegistrySha256,
  migrationIdentity,
  connectionString: web.replace('web:', 'finance:'),
};
it('keeps posted-only downloads separate from the complete journal, independent of feature flags', () => {
  expect(financeEdition(undefined, true)).toEqual({
    version: 180,
    fees: true,
    openings: true,
    workspace: true,
  });
  for (const prior of [109, 143, 144, 150, 167, 180]) expect(() => financeEdition(prior, true)).toThrow();
  for (const prior of [143, 151, 152, 168, 175, 179, 180, 181, 999, undefined])
    expect(financeEdition(prior, false)).toEqual({
      version: prior,
      fees: false,
      openings: false,
      workspace: false,
    });
  for (const prior of [144, 145, 146, 147, 148, 149])
    expect(financeEdition(prior, false)).toEqual({
      version: prior,
      fees: false,
      openings: true,
      workspace: false,
    });
  for (const prior of [150, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167])
    expect(financeEdition(prior, false)).toEqual({
      version: prior,
      fees: true,
      openings: true,
      workspace: prior === 167,
    });
});
it('requires the exact registered source, scoped build and complete migration order', () => {
  expect(isOwnerFinanceBuild(current, migrationIdentity)).toBe(true);
  expect(registeredPeriodClosingRuntimeBuild(current)).toBe(true);
  for (const mismatch of [
    { ...current, migrationRegistrySha256: '0'.repeat(64) },
    { ...current, sourceSchemaVersion: 179 },
    { ...current, sourceSchemaVersion: 181 },
  ]) {
    expect(isOwnerFinanceBuild(mismatch, migrationIdentity)).toBe(false);
    expect(registeredPeriodClosingRuntimeBuild(mismatch)).toBe(false);
    expect(() => syntheticOwnerFinance('test', web, mismatch)).toThrow();
  }
  for (const identity of [
    migrationIdentity.slice(1),
    migrationIdentity.slice(0, -1),
    [...migrationIdentity, migrationIdentity.at(-1)],
    migrationIdentity.map((r: { version: string; name: string }, i: number) =>
      i === 147 ? { ...r, name: 'changed' } : r,
    ),
  ]) {
    expect(isOwnerFinanceBuild(current, identity)).toBe(false);
    expect(() => syntheticOwnerFinance('test', web, { ...current, migrationIdentity: identity })).toThrow();
  }
});
it('exposes all registered test controls with separate login and refuses production configuration', () => {
  const features = syntheticOwnerFinance('test', web, current);
  for (const name of financeRuntimeFeatureNames)
    if (name !== 'periodClosing') expect(features[name], name).toBe(true);
  expect(features.periodClosing).toBeUndefined();
  expect(features).toMatchObject({
    syntheticPeriodClosing168: true,
    syntheticOwnerWorkspace167: true,
    syntheticUnclassified174: true,
  });
  for (const env of ['production', 'staging', 'development'])
    expect(() => syntheticOwnerFinance(env, web, current)).toThrow();
  for (const connectionString of [
    web,
    current.connectionString.replace('127.0.0.1', 'localhost'),
    current.connectionString + '2',
  ])
    expect(() => syntheticOwnerFinance('test', web, { ...current, connectionString })).toThrow();
});
