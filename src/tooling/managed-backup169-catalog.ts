import {managedProvider168SourceProfile} from './managed-provider168-catalog.ts';
import {managedBackup169Identity} from './managed-backup169-identity.ts';
// The reviewed data formats and routines are unchanged. The catalog explicitly
// includes the sole permitted predefined read-role membership and its options.
export const managedBackup169SourceProfile=Object.freeze({
 ...managedProvider168SourceProfile,
 sourceSchemaVersion:169,
 migrationVersion:managedBackup169Identity.version,
 migrationName:managedBackup169Identity.name,
 migrationSha256:'4e89c4893ea1fc0140a1cc98b48a6fe5beb2a2d40e3340da7be044a604bc70a2',
 migrationRegistrySha256:'64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc',
 schemaObjectCount:19895,
 schemaSha256:'f5842dcad7c72acd18b0fc3e7c2d2f80a2eda0872c8905dd0d57efcd554de60e',
 registered:true
});
