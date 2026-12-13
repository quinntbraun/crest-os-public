import {operations178RecoveryCatalog} from './operations178-catalog.ts';
import {checkedReports179Identity,checkedReports179SourceProfile} from './checked-reports179-identity.ts';

export const checkedReports179RecoveryCatalog=Object.freeze({
  ...operations178RecoveryCatalog,
  ...checkedReports179SourceProfile,
  migrationVersion: checkedReports179Identity.version,
  migrationName: checkedReports179Identity.name,
  routineCount: 2186,
  routineSha256: 'a731421d0acc2c380119a21d3557fa2e1e12c1140f6815e33e1fede03ff0f7a3',
  schemaObjectCount: 21427,
  schemaSha256: '693c9690b26f6157fd49c68c420d1d0f5b7c1dfc5d3bc24bd6a6594db7b6f136',
  normalRecoveryAdmission: checkedReports179SourceProfile.registered,
});
