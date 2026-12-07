import {feeOriginal162SourceProfile} from '../../src/tooling/fee-original162-catalog.ts';
import {ownerFee161SourceProfile} from '../../src/tooling/owner-fee161-catalog.ts';
import {ownerExternalMatch160SourceProfile} from '../../src/tooling/owner-external-match160-catalog.ts';
import {ownerExternalMatch159SourceProfile} from '../../src/tooling/owner-external-match159-catalog.ts';
import {ownerExternalEvidence158SourceProfile} from '../../src/tooling/owner-external-evidence158-catalog.ts';
import {ownerActualReturn157SourceProfile} from '../../src/tooling/owner-actual-return157-catalog.ts';
import {ownerMoney156SourceProfile} from '../../src/tooling/owner-money156-catalog.ts';
import {ownerMoney155SourceProfile} from '../../src/tooling/owner-money155-catalog.ts';
import {ownerMoney154SourceProfile} from '../../src/tooling/owner-money154-catalog.ts';
import {ownerMoney153SourceProfile} from '../../src/tooling/owner-money153-catalog.ts';
import {ownerMoneyPrivateCandidateProposals} from '../../src/tooling/owner-money-catalog.ts';
import {ownerMoney152SourceProfile} from '../../src/tooling/owner-money152-catalog.ts';
import {normalizeOwnerOpeningReasonDump} from '../../src/tooling/owner-opening-reason-definition.ts';
import {normalizeOwnerActualReturnReasonDump} from '../../src/tooling/owner-actual-return-reason-definition.ts';
// Disposable held-schema rehearsal only. Does not alter registered138 backup
// profiles, approve an opening or expose a restored application to real traffic.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {fee150Parts} from './fee150-candidate.mjs';
import {ownerOpeningPrivateCandidateProposals} from '../../src/tooling/owner-opening-catalog.ts';
import {rememberRecoverySchema,recoverySchemaDifference} from './recovery-schema-diagnostic.mjs';
import {readFile,realpath,rm,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {connect,inventory,keyPair,normalizedSchema,postgresTool,privateWorkspace,recoveryCluster,roleDefinitions,run} from './recovery-drill.mjs';
import {openingSupplier141Parts} from './opening-supplier141-candidate.mjs';
import {openingDocument142Parts} from './opening-document142-candidate.mjs';
import {openingBalanceDetailsParts} from './opening-balance-details-parts.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function exerciseOpeningFundsCandidateRestore(source,url,inspect,{schemaVersion=138,openingBalanceDetails=false,additionalProposals=[],ownerActualReturn=false,ownerExternalEvidence=false,ownerExternalMatch=false,ownerExternalMatchCorrections=false,ownerCustodyFees=false,ownerMixedFees=false,ownerFeeRuntime=false,diagnosticDirectory=process.env.CREST_TEST_EVIDENCE_DIRECTORY}={}){
 assert([138,139,140,141,142,143,144,145,146,147,148,149,150,152,153,154,155,156,157,158,159,160,161,162].includes(schemaVersion));
 assert(typeof openingBalanceDetails==='boolean'&&(!openingBalanceDetails||[142,143,144,145,146,147,148,149,150,152,153,154,155,156,157,158,159,160,161,162].includes(schemaVersion))&&(![143,144,145,146,147,148,149,150,152,153,154,155,156,157,158,159,160,161,162].includes(schemaVersion)||openingBalanceDetails));
 const registered152=schemaVersion===152||schemaVersion===153||schemaVersion===154||schemaVersion===155||schemaVersion===156||schemaVersion===157||schemaVersion===158||schemaVersion===159||schemaVersion===160||schemaVersion===161||schemaVersion===162,registeredProfile=schemaVersion===162?feeOriginal162SourceProfile:schemaVersion===161?ownerFee161SourceProfile:schemaVersion===160?ownerExternalMatch160SourceProfile:schemaVersion===159?ownerExternalMatch159SourceProfile:schemaVersion===158?ownerExternalEvidence158SourceProfile:schemaVersion===157?ownerActualReturn157SourceProfile:schemaVersion===156?ownerMoney156SourceProfile:schemaVersion===155?ownerMoney155SourceProfile:schemaVersion===154?ownerMoney154SourceProfile:schemaVersion===153?ownerMoney153SourceProfile:ownerMoney152SourceProfile;
 assert(typeof ownerActualReturn==='boolean');let actualReturnPlan;
 if(ownerActualReturn){actualReturnPlan=JSON.parse(await readFile(new URL('../../planning/OWNER_ACTUAL_RETURN157_PLAN.json',import.meta.url),'utf8'));assert.equal(schemaVersion,156);assert.equal(openingBalanceDetails,true);assert.equal(actualReturnPlan.registered,false);assert.equal(actualReturnPlan.productionActivation,false);assert.deepEqual(additionalProposals,[actualReturnPlan.file]);assert.equal(hash(await readFile(new URL('../../'+actualReturnPlan.file,import.meta.url))),actualReturnPlan.sha256);assert.equal((await source.query("SELECT to_regclass('crest.owner_actual_capital_returns') IS NOT NULL AS present")).rows[0].present,true);}
 let externalEvidencePlan;
 assert.equal(typeof ownerExternalEvidence,'boolean');
 if(ownerExternalEvidence){
  externalEvidencePlan=JSON.parse(await readFile(new URL('../../planning/OWNER_EXTERNAL_EVIDENCE158_PLAN.json',import.meta.url),'utf8'));
  assert.equal(ownerActualReturn,false);assert.equal(schemaVersion,157);assert.equal(openingBalanceDetails,true);
  assert.equal(externalEvidencePlan.registered,false);assert.equal(externalEvidencePlan.productionActivation,false);
  assert.equal(externalEvidencePlan.baseSchemaVersion,157);assert.equal(externalEvidencePlan.baseRegistrySha256,ownerActualReturn157SourceProfile.migrationRegistrySha256);
  assert.deepEqual(additionalProposals,[externalEvidencePlan.file]);
  assert.equal(hash(await readFile(new URL('../../'+externalEvidencePlan.file,import.meta.url))),externalEvidencePlan.sha256);
  assert.equal(externalEvidencePlan.parts.length,4);
  for(const part of externalEvidencePlan.parts)assert.equal(hash(await readFile(new URL('../../'+part.file,import.meta.url))),part.sha256);
  assert.equal((await source.query("SELECT to_regclass('crest.owner_external_envelopes') IS NOT NULL AND to_regclass('crest.owner_external_evidence_revisions') IS NOT NULL AS present")).rows[0].present,true);
 }
 let externalMatchPlan;
 assert.equal(typeof ownerExternalMatch,'boolean');
 if(ownerExternalMatch){
  externalMatchPlan=JSON.parse(await readFile(new URL('../../planning/OWNER_EXTERNAL_MATCH159_PLAN.json',import.meta.url),'utf8'));
  assert.equal(ownerActualReturn,false);assert.equal(ownerExternalEvidence,false);assert.equal(schemaVersion,158);assert.equal(openingBalanceDetails,true);
  assert.equal(externalMatchPlan.registered,false);assert.equal(externalMatchPlan.productionActivation,false);assert.equal(externalMatchPlan.baseSourceSchemaVersion,158);
  assert.deepEqual(additionalProposals,['planning/proposals/owner_external_match159.sql']);assert.equal(externalMatchPlan.file,additionalProposals[0]);
  assert.equal(hash(await readFile(new URL('../../'+externalMatchPlan.file,import.meta.url))),externalMatchPlan.sha256);
  for(const part of externalMatchPlan.parts)assert.equal(hash(await readFile(new URL('../../'+part.file,import.meta.url))),part.sha256);
  assert.equal((await source.query("SELECT to_regclass('crest.owner_external_match_actions') IS NOT NULL AS present")).rows[0].present,true);
 }
 let correctionPlan;
 assert.equal(typeof ownerExternalMatchCorrections,'boolean');
 if(ownerExternalMatchCorrections){
  correctionPlan=JSON.parse(await readFile(new URL('../../planning/OWNER_EXTERNAL_MATCH160_CORRECTIONS.json',import.meta.url),'utf8'));
  assert.equal(schemaVersion,159);assert.equal(openingBalanceDetails,true);assert.equal(ownerActualReturn||ownerExternalEvidence||ownerExternalMatch,false);assert.equal(correctionPlan.registered,false);assert.equal(correctionPlan.productionActivation,false);assert.equal(correctionPlan.baseSourceSchemaVersion,159);
  assert.deepEqual(additionalProposals,[correctionPlan.file]);assert.equal(correctionPlan.file,'planning/proposals/owner_external_match160.sql');assert.equal(hash(await readFile(new URL('../../'+correctionPlan.file,import.meta.url))),correctionPlan.sha256);
 }
 let custodyFeePlan;assert.equal(typeof ownerCustodyFees,'boolean');
 if(ownerCustodyFees){custodyFeePlan=JSON.parse(await readFile(new URL('../../planning/OWNER_CUSTODY_FEE161_BASELINES.json',import.meta.url),'utf8'));assert.equal(schemaVersion,160);assert.equal(openingBalanceDetails,true);assert.equal(ownerActualReturn||ownerExternalEvidence||ownerExternalMatch||ownerExternalMatchCorrections,false);assert.equal(custodyFeePlan.registered,false);assert.equal(custodyFeePlan.productionActivation,false);assert.equal(custodyFeePlan.baseSourceSchemaVersion,160);assert.deepEqual(additionalProposals,['planning/proposals/owner_custody_fee161.sql']);assert.equal(hash(await readFile(new URL('../../'+additionalProposals[0],import.meta.url))),custodyFeePlan.proposalSha256);}
 let mixedFeePlan;assert.equal(typeof ownerMixedFees,'boolean');assert.equal(typeof ownerFeeRuntime,'boolean');assert(!ownerFeeRuntime||ownerMixedFees);
 if(ownerMixedFees){
  mixedFeePlan=JSON.parse(await readFile(new URL(ownerFeeRuntime?'../../planning/OWNER_FEE161_PLAN.json':'../../planning/OWNER_MIXED_FEE161_RECOVERY_BASELINES.json',import.meta.url),'utf8'));
  assert.equal(schemaVersion,160);assert.equal(openingBalanceDetails,true);assert.equal(ownerActualReturn||ownerExternalEvidence||ownerExternalMatch||ownerExternalMatchCorrections||ownerCustodyFees,false);
  assert.equal(mixedFeePlan.schemaVersion,1);assert.equal(mixedFeePlan.registered,false);assert.equal(mixedFeePlan.baseSourceSchemaVersion,160);assert.equal(mixedFeePlan.productionActivation,false);
  if(ownerFeeRuntime){assert.equal(mixedFeePlan.file,'planning/proposals/owner_fee161.sql');assert.deepEqual(additionalProposals,[mixedFeePlan.file]);assert.equal(hash(await readFile(new URL('../../'+mixedFeePlan.file,import.meta.url))),mixedFeePlan.sha256);assert.deepEqual(mixedFeePlan.parts.map(part=>part.file),['planning/proposals/owner_custody_fee161_custody_only.sql','planning/proposals/owner_mixed_fee161.sql','planning/proposals/owner_mixed_fee161_matching.sql','planning/proposals/owner_mixed_fee161_sources.sql','planning/proposals/owner_fee161_runtime.sql']);mixedFeePlan.candidateSha256=mixedFeePlan.sha256;}else assert.deepEqual(additionalProposals,['planning/proposals/owner_custody_fee161_custody_only.sql','planning/proposals/owner_mixed_fee161.sql','planning/proposals/owner_mixed_fee161_matching.sql','planning/proposals/owner_mixed_fee161_sources.sql']);
  if(!ownerFeeRuntime)assert.deepEqual(mixedFeePlan.parts.map(part=>part.file),additionalProposals);
  for(const part of mixedFeePlan.parts)assert.equal(hash(await readFile(new URL('../../'+part.file,import.meta.url))),part.sha256);
  if(!ownerFeeRuntime)assert.equal(hash(Buffer.from(JSON.stringify(mixedFeePlan.parts))),mixedFeePlan.candidateSha256);
 }
 if(registered152){
  assert.equal(additionalProposals.length,ownerMixedFees?(ownerFeeRuntime?1:4):ownerActualReturn||ownerExternalEvidence||ownerExternalMatch||ownerExternalMatchCorrections||ownerCustodyFees?1:0);const raw=await readFile(new URL(schemaVersion===162?'../../tests/support/registered162-migration-checksums.json':schemaVersion===161?'../../tests/support/registered161-migration-checksums.json':schemaVersion===160?'../../tests/support/registered160-migration-checksums.json':schemaVersion===159?'../../tests/support/registered159-migration-checksums.json':schemaVersion===158?'../../tests/support/registered158-migration-checksums.json':schemaVersion===157?'../../tests/support/registered157-migration-checksums.json':schemaVersion===156?'../../tests/support/registered156-migration-checksums.json':schemaVersion===155?'../../tests/support/registered155-migration-checksums.json':schemaVersion===154?'../../tests/support/registered154-migration-checksums.json':schemaVersion===153?'../../tests/support/registered153-migration-checksums.json':'../../tests/support/registered152-migration-checksums.json',import.meta.url)),registry=JSON.parse(raw);
  assert.equal(hash(raw),registeredProfile.migrationRegistrySha256);
  assert.deepEqual((await source.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  assert.equal(hash(await readFile(new URL('../../supabase/migrations/'+registry.migrations.at(-1).file,import.meta.url))),registeredProfile.migrationSha256);
 }
 // The current20-owner-proposal rehearsal has exactly43 additional files.
 // Preserve the old generic bound; admit the larger set only by exact identity.
 const currentMoney=schemaVersion===150&&openingBalanceDetails&&isDeepStrictEqual(additionalProposals,[...fee150Parts,...ownerMoneyPrivateCandidateProposals.map(row=>row.file)]);
 const currentOpening=schemaVersion===150&&openingBalanceDetails&&isDeepStrictEqual(additionalProposals,[...fee150Parts,...ownerOpeningPrivateCandidateProposals.map(row=>row.file)]);
 assert(Array.isArray(additionalProposals)&&(additionalProposals.length<=42||currentOpening||currentMoney)&&new Set(additionalProposals).size===additionalProposals.length);
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const workspace=await privateWorkspace();let cluster,restored;const age=join(root,'.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''));
 try{
  const proposalPaths=registered152?[]:openingBalanceDetails?openingBalanceDetailsParts:schemaVersion===142?openingDocument142Parts:schemaVersion===141?openingSupplier141Parts:['20270201180000_opening_journal_context.sql','20270202180000_opening_funds_sources.sql','20270203180000_opening_journal_funds_context.sql','20270204180000_opening_funds_export_history.sql','20270205180000_opening_funds_recovery_read.sql'].map(name=>'planning/proposals/'+name);
  const proposals=[];for(const path of [...proposalPaths,...additionalProposals]){if(!(ownerExternalMatch&&path==='planning/proposals/owner_external_match159.sql'||ownerExternalMatchCorrections&&path==='planning/proposals/owner_external_match160.sql'||ownerCustodyFees&&path==='planning/proposals/owner_custody_fee161.sql'||ownerMixedFees&&mixedFeePlan.parts.some(part=>part.file===path)||ownerFeeRuntime&&path===mixedFeePlan.file))assert.match(path,/^planning\/proposals\/(?:[0-9]{14}_[a-z0-9_]+|finance-initial-statement-reconciliation-(?:preview|approval))\.sql$/);const bytes=await readFile(join(root,path));proposals.push({name:path.slice('planning/proposals/'.length),bytes:bytes.length,sha256:hash(bytes)});}
  const keys=await keyPair(workspace),wrong=await keyPair(workspace);let dump,rows,schema,roles,order,policies;
  const normalize=bytes=>{let sql=normalizedSchema(bytes,policies);if(currentOpening||currentMoney||registered152)sql=normalizeOwnerOpeningReasonDump(sql);return ownerActualReturn||schemaVersion===157||schemaVersion===158||schemaVersion===159||schemaVersion===160||schemaVersion===161||schemaVersion===162?normalizeOwnerActualReturnReasonDump(sql):sql;};
  await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');try{
   await source.query("SET LOCAL timezone='UTC';SET LOCAL datestyle='ISO, YMD';SET LOCAL bytea_output='hex'");
   const snapshot=(await source.query('SELECT pg_export_snapshot() AS id')).rows[0].id;
   roles=await roleDefinitions(source,true);order=(await source.query("SELECT rolname FROM pg_roles WHERE rolname~'^crest_[a-z_]+$' ORDER BY oid")).rows.map(row=>row.rolname);assert.deepEqual(order.slice().sort(),roles.map(row=>row.rolname));
   policies=(await source.query("SELECT n.nspname AS \"schemaName\",c.relname AS \"tableName\",p.polname AS \"policyName\",ARRAY(SELECT r.rolname::text FROM unnest(p.polroles) AS member(oid) JOIN pg_roles r ON r.oid=member.oid ORDER BY r.rolname COLLATE \"C\") AS roles FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND cardinality(p.polroles)>1 ORDER BY n.nspname,c.relname,p.polname")).rows;
   rows=await inventory(source);schema=normalize(await postgresTool('pg_dump',url,['--schema-only','--snapshot',snapshot]));rememberRecoverySchema(schema);dump=await postgresTool('pg_dump',url,['--format=custom','--snapshot',snapshot]);assert.equal(dump.subarray(0,5).toString(),'PGDMP');
  }finally{await source.query('ROLLBACK');}
  // Authenticate the entire in-memory dump before any restore SQL executes.
  // Real baseline/profile checks remain required by production capture/restore.
  const cipher=await run(age,['--encrypt','--recipient',keys.recipient],{input:dump});assert(cipher.length>0);assert(!cipher.includes(Buffer.from('PGDMP')));
  await assert.rejects(run(age,['--decrypt','--identity',wrong.path],{input:cipher}));const corrupted=Buffer.from(cipher);corrupted[corrupted.length-1]^=1;await assert.rejects(run(age,['--decrypt','--identity',keys.path],{input:corrupted}));
  if(diagnosticDirectory)await writeFile(join(diagnosticDirectory,'restore-phase.json'),JSON.stringify({phase:'decrypt'}));
  const plaintext=await run(age,['--decrypt','--identity',keys.path],{input:cipher});assert.equal(hash(plaintext),hash(dump));assert.equal(plaintext.length,dump.length);
  if(diagnosticDirectory)await writeFile(join(diagnosticDirectory,'restore-phase.json'),JSON.stringify({phase:'new_cluster'}));
  cluster=await recoveryCluster();const target=await cluster.database();restored=await connect(target);assert.equal((await restored.query("SELECT count(*)::int AS n FROM pg_namespace WHERE nspname IN('auth','crest','crest_private','crest_commands')")).rows[0].n,0);
  for(const name of order){assert.match(name,/^crest_[a-z_]+$/);const role=roles.find(row=>row.rolname===name);assert(role);await restored.query('CREATE ROLE "'+name+'" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION '+(role.rolbypassrls?'BYPASSRLS':'NOBYPASSRLS'));}
  if(diagnosticDirectory)await writeFile(join(diagnosticDirectory,'restore-phase.json'),JSON.stringify({phase:'restore_database'}));
  await postgresTool('pg_restore',target,['--exit-on-error','--single-transaction'],plaintext);
  assert.deepEqual(await inventory(restored),rows);assert.deepEqual(await roleDefinitions(restored,true),roles);
  if(diagnosticDirectory)await writeFile(join(diagnosticDirectory,'restore-phase.json'),JSON.stringify({phase:'compare_schema'}));
  const restoredSchema=normalize(await postgresTool('pg_dump',target,['--schema-only']));
  if(additionalProposals.length&&hash(restoredSchema)!==hash(schema)&&diagnosticDirectory){
   const blocks=sql=>new Map(sql.split(/(?=^-- Name: )/m).map(block=>[block.split('\n')[0],block]));
   const before=blocks(schema),after=blocks(restoredSchema),differences=[...before].filter(([name,sql])=>after.get(name)!==sql).map(([name,sql])=>({name,before:sql,after:after.get(name)}));
   assert(differences.length<=20&&JSON.stringify(differences).length<=1048576);
   const directory=join(diagnosticDirectory,'private-diagnostics');await mkdir(directory,{recursive:true});await writeFile(join(directory,'opening-posted-schema-differences.json'),JSON.stringify(differences,null,2)+'\n');
  }
  if([141,147,148,149,150].includes(schemaVersion)&&hash(restoredSchema)!==hash(schema)&&diagnosticDirectory){
   const directory=join(diagnosticDirectory,'private-diagnostics');await mkdir(directory,{recursive:true});assert(Buffer.byteLength(schema)<=16777216&&Buffer.byteLength(restoredSchema)<=16777216);await writeFile(join(directory,'source-schema.sql'),schema);await writeFile(join(directory,'restored-schema.sql'),restoredSchema);await writeFile(join(directory,'schema-difference.json'),JSON.stringify(recoverySchemaDifference(hash(schema),restoredSchema,{schemaVersion}),null,2));
  }
  if(schemaVersion===141&&hash(restoredSchema)!==hash(schema)&&process.env.CREST_TEST_EVIDENCE_DIRECTORY){
   // Synthetic fixture table DDL only; retained locally, never emitted to TAP.
   const tables=sql=>new Map(sql.split(/(?=^-- Name: )/m).filter(block=>/^-- Name: [a-z_]+; Type: TABLE; Schema: crest;/m.test(block)).map(block=>[block.split('\n')[0],block]));
   const before=tables(schema),after=tables(restoredSchema),differences=[...before].filter(([name,sql])=>after.get(name)!==sql).map(([name,sql])=>({name,before:sql,after:after.get(name)}));
   assert(differences.length<=4&&JSON.stringify(differences).length<=131072);const directory=join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'private-diagnostics');await mkdir(directory,{recursive:true});await writeFile(join(directory,'table-definition-differences.json'),JSON.stringify(differences,null,2)+'\n');
  }
  assert.equal(hash(restoredSchema),hash(schema),JSON.stringify(recoverySchemaDifference(hash(schema),restoredSchema,{schemaVersion})));
  assert.equal((await restored.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,schemaVersion);
  if(diagnosticDirectory)await writeFile(join(diagnosticDirectory,'restore-phase.json'),JSON.stringify({phase:'inspect_sources'}));
  await inspect(restored,target);
  return{profile:ownerFeeRuntime?'crest.held-owner-fee-runtime-database-restore-rehearsal.v1':ownerMixedFees?'crest.held-owner-mixed-fees-database-restore-rehearsal.v1':ownerCustodyFees?'crest.held-owner-custody-fees-database-restore-rehearsal.v1':ownerExternalMatchCorrections?'crest.held-owner-external-match-corrections-database-restore-rehearsal.v1':ownerExternalMatch?'crest.held-owner-external-match-database-restore-rehearsal.v1':ownerExternalEvidence?'crest.held-owner-external-evidence-database-restore-rehearsal.v1':ownerActualReturn?'crest.held-owner-actual-return-database-restore-rehearsal.v1':registered152?'crest.registered'+schemaVersion+'-database-restore-rehearsal.v1':additionalProposals.length?'crest.held-opening-posted-restore-rehearsal.v1':openingBalanceDetails?'crest.held-opening-balance-details-restore-rehearsal.v1':schemaVersion===142?'crest.held-opening-document-restore-rehearsal.v1':schemaVersion===141?'crest.held-opening-supplier-restore-rehearsal.v1':'crest.held-opening-funds-restore-rehearsal.v1',proposals,...ownerMixedFees?{candidateSha256:mixedFeePlan.candidateSha256}:ownerCustodyFees?{candidateSha256:custodyFeePlan.proposalSha256}:ownerExternalMatchCorrections?{candidateSha256:correctionPlan.sha256}:ownerExternalMatch?{candidateSha256:externalMatchPlan.sha256}:ownerExternalEvidence?{candidateSha256:externalEvidencePlan.sha256}:ownerActualReturn?{candidateSha256:actualReturnPlan.sha256}:{},tableCount:rows.length,schemaSha256:hash(schema),dumpSha256:hash(dump),encryptedDumpBytes:cipher.length,rolesRecreated:roles.length,independentCluster:true,registered:registered152&&!ownerActualReturn&&!ownerExternalEvidence&&!ownerExternalMatch&&!ownerExternalMatchCorrections&&!ownerCustodyFees&&!ownerMixedFees,completeBackup:false,productionReopenAccepted:false};
 }finally{if(restored)await restored.end();if(cluster)await cluster.close();assert.equal(await realpath(workspace),workspace);await rm(workspace,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
}
