import { physicalMoney182RecoveryCatalog } from './physical-money182-catalog.ts';
import { settlementClose183Identity, settlementClose183SourceProfile } from './settlement-close183-identity.ts';

export const settlementClose183RecoveryCatalog = Object.freeze({
  ...physicalMoney182RecoveryCatalog,
  ...settlementClose183SourceProfile,
  migrationVersion: settlementClose183Identity.version,
  migrationName: settlementClose183Identity.name,
  sourceCount: 266,
  routineCount: 2320,
  routineSha256: 'c33a02b8c320f48394f3ed5527bfa4d9f4a46d0f3e2047a2303cda3296d11e36',
  schemaObjectCount: 22477,
  schemaSha256: '9ef999c08da70bd2bba1b917b61c10e0da6a7257bdf76561f5c15ed816a029eb',
  normalRecoveryAdmission: settlementClose183SourceProfile.registered,
});
