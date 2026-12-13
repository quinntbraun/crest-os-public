import { checkedReports179RecoveryCatalog } from './checked-reports179-catalog.ts';
import { fieldService180Identity, fieldService180SourceProfile } from './field-service180-identity.ts';

export const fieldService180RecoveryCatalog = Object.freeze({
  ...checkedReports179RecoveryCatalog,
  ...fieldService180SourceProfile,
  migrationVersion: fieldService180Identity.version,
  migrationName: fieldService180Identity.name,
  sourceCount: 263,
  routineCount: 2232,
  routineSha256: '9ec88b8dce784568be871aa154be11695662b559cc25d5f8110c9c1f5e776e2c',
  schemaObjectCount: 22104,
  schemaSha256: '5187605e0a4eebab4ffd75db86f591e7989bd2615be4094830044d8a3127271f',
  normalRecoveryAdmission: fieldService180SourceProfile.registered,
});
