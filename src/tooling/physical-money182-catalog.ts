import { reviewedBooks181RecoveryCatalog } from './reviewed-books181-catalog.ts';
import { physicalMoney182Identity, physicalMoney182SourceProfile } from './physical-money182-identity.ts';

export const physicalMoney182RecoveryCatalog = Object.freeze({
  ...reviewedBooks181RecoveryCatalog,
  ...physicalMoney182SourceProfile,
  migrationVersion: physicalMoney182Identity.version,
  migrationName: physicalMoney182Identity.name,
  sourceCount: 265,
  routineCount: 2290,
  routineSha256: '98931cc53ee9dd5f2cd2c3dd4e24e8ebe25f38d4e8342ccccbb013a47f0f4c48',
  schemaObjectCount: 22324,
  schemaSha256: '9e2f0934b9c1837900542db7abfe1d5e761f692f0aa75f4b1a1255b147ba404a',
  normalRecoveryAdmission: physicalMoney182SourceProfile.registered,
});
