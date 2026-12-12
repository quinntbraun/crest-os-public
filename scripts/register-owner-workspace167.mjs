// Register the reviewed source only. This never connects to or upgrades a database.
import assert from 'node:assert/strict';
import {readFile,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ownerWorkspace167BusinessSourceInventory} from '../src/bookkeeping/owner-workspace167-source-columns.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const plan=JSON.parse(await readFile('planning/OWNER_WORKSPACE167_RUNTIME_CANDIDATE.json','utf8'));
const candidate=await readFile(plan.candidateFile);assert.equal(sha(candidate),plan.candidateSha256);
const accepted=JSON.parse(await readFile('planning/CURRENT167_REOPENING_UI_ACCEPTANCE.json','utf8'));
assert.equal(accepted.candidateSha256,plan.candidateSha256);assert.equal(accepted.registrySha256,plan.predictedRegistrySha256);
for(const field of ['ordinaryCliLateFailureRollsBackAllSchemaMetadataGrantsAndLedger','normalHttpsInitialReviewFromApprovedOpening','normalHttpsPeriodReopeningAndExactRecovery','ledgerUnchanged'])assert.equal(accepted[field],true);
assert.equal(accepted.realUseReady,false);
async function preserve(path,bytes){try{await access(path);assert.deepEqual(await readFile(path),bytes);}catch(error){if(error.code!=='ENOENT')throw error;await writeFile(path,bytes);}}
const registryBytes=await readFile('supabase/migration-checksums.json'),registry=JSON.parse(registryBytes);assert([166,167].includes(registry.migrations.length));
if(registry.migrations.length===166){assert.equal(sha(registryBytes),'5a80bdf53aac979ab456e3e695bc3d38e87d7723f44c6ba424d748a967046137');await preserve('tests/support/registered166-migration-checksums.json',registryBytes);}
const historical=JSON.parse(await readFile('tests/support/registered166-migration-checksums.json'));assert.deepEqual(registry.migrations.slice(0,166),historical.migrations);
for(const row of historical.migrations)assert.equal(sha(await readFile('supabase/migrations/'+row.file)),row.sha256);
const entry={version:plan.migrationVersion,file:plan.migrationFile,sha256:plan.candidateSha256};
if(registry.migrations.length===166)registry.migrations.push(entry);else assert.deepEqual(registry.migrations[166],entry);
const next=Buffer.from(JSON.stringify(registry,null,2)+'\n');assert.equal(sha(next),plan.predictedRegistrySha256);
await preserve('supabase/migrations/'+plan.migrationFile,candidate);
const coverageBytes=await readFile('planning/SECURITY_EXPORT_COVERAGE.json'),coverage=JSON.parse(coverageBytes);assert([166,167].includes(coverage.migrationCount));
if(coverage.migrationCount===166)await preserve('tests/support/registered166-security-export-coverage.json',coverageBytes);
const priorCoverage=JSON.parse(await readFile('tests/support/registered166-security-export-coverage.json'));
assert.equal(priorCoverage.migrationCount,166);assert.equal(priorCoverage.tables.length,238);
const expected=new Map(ownerWorkspace167BusinessSourceInventory.map(row=>[row.source,row.columns]));
const tables=new Map(coverage.tables.map(row=>[row.table,row]));
for(const [table,columns]of expected){const previous=tables.get(table);if(previous){assert.equal(previous.scope,'business');assert(previous.required.every(column=>columns.includes(column)));previous.required=[...columns];}else{assert(['crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_external_evidence_order_entries','crest.owner_external_evidence_order_heads'].includes(table));coverage.tables.push({table,scope:'business',required:[...columns],excluded:[],partialEvidenceGroup:null});}}
assert.equal(coverage.tables.length,242);coverage.migrationCount=167;
const compatibilityBytes=await readFile('release/compatibility.json'),compatibility=JSON.parse(compatibilityBytes);assert([166,167].includes(compatibility.schemaMaximum));assert.equal(compatibility.productionActivation,'blocked');
if(compatibility.schemaMaximum===166)await preserve('tests/support/registered166-compatibility.json',compatibilityBytes);
compatibility.schemaMaximum=167;
await writeFile('supabase/migration-checksums.json',next);await writeFile('planning/SECURITY_EXPORT_COVERAGE.json',JSON.stringify(coverage,null,2)+'\n');await writeFile('release/compatibility.json',JSON.stringify(compatibility,null,2)+'\n');
const adoption={schemaVersion:1,registered:true,registeredSourceOnly:true,sourceSchemaVersion:167,baseSourceSchemaVersion:166,migrationFile:plan.migrationFile,migrationVersion:entry.version,migrationName:plan.migrationName,migrationSha256:entry.sha256,migrationRegistrySha256:sha(next),sourceCount:242,businessSourceCount:220,businessVocabularyVersion:25,financeFormatVersion:36,routineCount:1930,routineSha256:'e126de0867409b7cf04216e867c4145437decbc9c4a349c8f1b43fcec895e451',schemaObjectCount:19894,schemaSha256:'29bbbade98f86afea18ffce9250ef9ba2e89b54adcb0500be1e11aab63337681',sourceAcceptance:'CURRENT167_REOPENING_UI_ACCEPTANCE.json',normalRegisteredRuntimeVerificationPending:true,normalCoordinatedRecoveryPending:true,applicationImagePending:true,authoritativeCloseImplemented:false,ownerDatabaseApplied:false,productionActivation:false,realUseReady:false};
try{const current=JSON.parse(await readFile('planning/OWNER_WORKSPACE167_ADOPTION.json','utf8'));for(const key of ['schemaVersion','registered','registeredSourceOnly','sourceSchemaVersion','baseSourceSchemaVersion','migrationFile','migrationVersion','migrationName','migrationSha256','migrationRegistrySha256','sourceCount','businessSourceCount','businessVocabularyVersion','financeFormatVersion','routineCount','routineSha256','schemaObjectCount','schemaSha256'])assert.deepEqual(current[key],adoption[key]);}catch(error){if(error.code!=='ENOENT')throw error;await writeFile('planning/OWNER_WORKSPACE167_ADOPTION.json',JSON.stringify(adoption,null,2)+'\n');}
console.log(JSON.stringify({sourceSchemaVersion:167,migrationRegistrySha256:sha(next),sourceCount:242,productionActivation:false}));
