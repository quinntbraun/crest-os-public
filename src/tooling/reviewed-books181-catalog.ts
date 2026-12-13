import { fieldService180RecoveryCatalog } from './field-service180-catalog.ts';
import { reviewedBooks181Identity, reviewedBooks181SourceProfile } from './reviewed-books181-identity.ts';

export const reviewedBooks181RecoveryCatalog = Object.freeze({
  ...fieldService180RecoveryCatalog,
  ...reviewedBooks181SourceProfile,
  migrationVersion: reviewedBooks181Identity.version,
  migrationName: reviewedBooks181Identity.name,
  sourceCount: 264,
  routineCount: 2275,
  routineSha256: '4c4ab99ec5db88134f954ff159c9da615c4112da2c633ed1f4debc330736cc99',
  schemaObjectCount: 22251,
  schemaSha256: 'b041a7917faf3a50b12847cc41b8510906480db5c34079db7c01038c6f7c555d',
  normalRecoveryAdmission: reviewedBooks181SourceProfile.registered,
});
