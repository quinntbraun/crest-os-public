// Forward adaptation of the reviewed23-part closing assembly. No registration,
// posting authority or production activation follows from generating this file.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {readPeriodClosing168BarrierAssembly} from './check-period-closing168-barrier-assembly.mjs';

const root=new URL('../',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const baseRegistrySha256='13ae52c66954fdc7914c12b00113f98781e9da9abe6acce859aaac7d7e76368f';
const predecessorAssemblySha256='62400838c0ec3539dd94b53ae9945cd3a087f662cbde7bc7406f3eb3c48a84b8';
const proposal='planning/proposals/20270528185400_period_closing_current.sql';
export async function assembleCurrentPeriodClosing171(read=path=>readFile(new URL(path,root))){
 try{
  const bytes=await read('tests/support/current170-frozen-migration-checksums.json');assert.equal(sha(bytes),baseRegistrySha256);
  const registry=JSON.parse(bytes);assert.equal(registry.migrations.length,170);
  for(const row of registry.migrations){assert.match(row.version,/^[0-9]{14}$/);assert.match(row.file,/^[0-9]{14}_[a-z][a-z0-9_]*\.sql$/);assert.equal(row.file.slice(0,14),row.version);}
  // Verify the historical assembly against its own frozen167 registry. This
  // read-only provenance check never substitutes that identity for the target.
  const frozen=await read('tests/support/registered167-migration-checksums.json');assert.equal(sha(frozen),'5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34');
  const predecessor=await readPeriodClosing168BarrierAssembly(path=>path==='supabase/migration-checksums.json'?frozen:read(path));assert.equal(predecessor.sha256,predecessorAssemblySha256);assert.equal(predecessor.partCount,23);
  const changes=[
   {from:'(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167',to:'(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170',count:7},
   {from:'(SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(167,168)',to:'(SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(170,171)',count:1}
  ];
  let body=predecessor.sql;
  for(const change of changes){assert.equal(body.split(change.from).length-1,change.count);assert(!body.includes(change.to));body=body.replaceAll(change.from,change.to);}
  // Every non-guard byte, including command bodies and protocol168 names,
  // remains identical to the reviewed assembly. Original files are never edited.
  let reversed=body;for(const change of [...changes].reverse())reversed=reversed.replaceAll(change.to,change.from);assert.equal(reversed,predecessor.sql);
  const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),expected=JSON.stringify(history);
  const header=`-- Held forward171 integration on exact registered170. Not registered or deployed.
-- Source23-part assembly SHA256 ${predecessorAssemblySha256}.
-- Only eight installation-cohort guards are adapted; protocol168 names remain.
RESET ROLE;
DO $current_closing_base$
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version COLLATE "C") FROM supabase_migrations.schema_migrations)
    IS DISTINCT FROM '${expected}'::jsonb
 OR to_regclass('crest.accounting_period_closes') IS NOT NULL THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CURRENT_PERIOD_CLOSING170_BASE_REQUIRED';
 END IF;
END $current_closing_base$;

`;
  const sql=header+body,output=Buffer.from(sql);
  return Object.freeze({sql,profile:'crest.current-period-closing171-assembly.v1',baseSourceSchemaVersion:170,baseRegistrySha256,predecessorAssemblySha256,acceptedFragmentCount:23,adaptedInstallationGuards:8,proposal,migrationVersion:'20270528185400',migrationName:'period_closing_current',byteSize:output.length,sha256:sha(output),registered:false,normalRuntimeAdmission:false,productionActivation:false,realUseReady:false});
 }catch{throw Error('CURRENT_PERIOD_CLOSING171_ASSEMBLY_REQUIRED');}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 assert(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--write');
 const {sql,...proof}=await assembleCurrentPeriodClosing171();
 if(process.argv[2]==='--write'){
  // The pinned CLI created this empty migration before it was moved to the
  // held proposal path. Never overwrite an existing implementation.
  assert.equal((await readFile(new URL(proposal,root))).length,0);
  await writeFile(new URL(proposal,root),sql);
  await writeFile(new URL('planning/CURRENT_PERIOD_CLOSING171_ASSEMBLY.json',root),JSON.stringify(proof,null,2)+'\n',{flag:'wx'});
 }
 console.log(JSON.stringify(proof));
}
