// Compatibility-only successor: business row and financial file formats remain
// unchanged, while source, migration and routine identities advance explicitly.
export const managedProvider168SourceProfile=Object.freeze({
 sourceSchemaVersion:168,
 migrationRegistrySha256:'dec04d7f5b5bba5be235ca9862171d612cffece198093c02eb0cdf68f7703ace',
 migrationSha256:'973d7e455e8c1d63a13c6484b5b4061529bd47a4cf377f1967a5f9916534f051',
 migrationVersion:'20270528185100',migrationName:'managed_provider_compatibility',
 sourceCount:242,registered:true,
 routineCount:1931,routineSha256:'9fba3b7101a3852d2c936607240d4df127e09a0849acfc8d2706314cb856387b',
 schemaObjectCount:19894,schemaSha256:'29bbbade98f86afea18ffce9250ef9ba2e89b54adcb0500be1e11aab63337681'
});
export function managedProvider168History(rows:readonly Readonly<{version:string;name:string}>[]|undefined){
 return rows?.length===168&&rows[166]?.version==='20270527185000'&&rows[166].name==='owner_workspace'
  &&rows[167]?.version===managedProvider168SourceProfile.migrationVersion&&rows[167].name===managedProvider168SourceProfile.migrationName;
}
