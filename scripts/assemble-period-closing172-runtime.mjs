import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {currentPeriodClosing171SourceProfile as base} from '../src/tooling/current-period-closing171-identity.ts';

const root=new URL('../',import.meta.url),hash=value=>createHash('sha256').update(value).digest('hex');
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
export const closingRuntimeSignatures=Object.freeze([
 'read_fictional_period_close_sources_v168('+auth+',uuid,bigint)',
 'lock_fictional_period_closing_save_v168('+auth+',uuid)',
 'lookup_fictional_period_closing_current_v168('+auth+',uuid,uuid,uuid)',
 'close_fictional_accounting_period_v168('+auth+',uuid,jsonb,jsonb)',
 'retire_fictional_period_closing_v168('+auth+',uuid,uuid,uuid,uuid,text)'
].map(name=>'crest_commands.'+name));

export async function assemblePeriodClosing172Runtime({writeNewProposal=false}={}){
 const registryBytes=await readFile(new URL('tests/support/registered171-migration-checksums.json',root));
 assert.equal(hash(registryBytes),base.migrationRegistrySha256);
 const registry=JSON.parse(registryBytes),history=[];assert.equal(registry.migrations.length,171);
 for(const migration of registry.migrations){
  assert.match(migration.file,/^\d{14}_[a-z0-9_]+\.sql$/);assert.equal(hash(await readFile(new URL('supabase/migrations/'+migration.file,root))),migration.sha256);
  history.push({version:migration.version,name:migration.file.slice(15,-4)});
 }
 const predecessor=registry.migrations.at(-1),version=String(BigInt(predecessor.version)+100n),name='period_closing_runtime_permissions';
 assert.equal(predecessor.version,'20270528185400');assert.equal(version,'20270528185500');
 const source=await readFile(new URL('supabase/migrations/'+predecessor.file,root),'utf8');
 const bodies=closingRuntimeSignatures.map(signature=>{
  const functionName=signature.slice(0,signature.indexOf('(')),needle=new RegExp('CREATE(?: OR REPLACE)? FUNCTION '+functionName.replaceAll('.','\\.')+'\\(','g');
  const definitions=[...source.matchAll(needle)];assert(definitions.length>0);
  const tail=source.slice(definitions.at(-1).index),opening=/\bAS\s+(\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$)/.exec(tail);assert(opening);
  const start=opening.index+opening[0].length,end=tail.indexOf(opening[1],start);assert(end>start);
  let body=tail.slice(start,end);
  // The final accepted171 DO block rewrites these two functions to take the
  // exclusive closing barrier. Reconstruct that exact first replacement.
  if(functionName==='crest_commands.lock_fictional_period_closing_save_v168'||functionName==='crest_commands.close_fictional_accounting_period_v168'){
   assert(body.includes('crest_commands.lock_mutation_authority('));
   body=body.replace('crest_commands.lock_mutation_authority(','crest_commands.lock_period_closing_mutation_authority_v168(');
  }
  return {signature,bodySha256:hash(body)};
 });
 const values=bodies.map(row=>"('"+row.signature+"','"+row.bodySha256+"')").join(',\n');
 const sql=`-- Forward172 owner-closing permissions; never changes financial function bodies.\n-- CLI-created template:20261203001533_period_closing_runtime_permissions.sql.\n-- Forward cohort follows the immutable171 tip; not registered or activated.\nRESET ROLE;\nDO $closing_runtime_base$\nDECLARE verified integer;\nBEGIN\n IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version COLLATE "C") FROM supabase_migrations.schema_migrations) IS DISTINCT FROM '${JSON.stringify(history)}'::jsonb THEN\n  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_RUNTIME_BASE_REQUIRED';\n END IF;\n SELECT count(*) INTO verified FROM (VALUES\n${values}\n ) expected(signature,body_sha256) JOIN pg_proc p ON p.oid=to_regprocedure(expected.signature)\n WHERE p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole\n AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']\n AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected.body_sha256\n AND NOT has_function_privilege('crest_finance_preview',p.oid,'EXECUTE')\n AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')\n AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')\n AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')\n AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE');\n IF verified<>5 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_RUNTIME_FUNCTIONS_REQUIRED';END IF;\nEND $closing_runtime_base$;\nSET LOCAL ROLE crest_finance_account_owner;\n${closingRuntimeSignatures.map(signature=>'GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview;').join('\n')}\nRESET ROLE;\n`;
 const proposal='planning/proposals/current-period-closing172-runtime.sql',path=new URL(proposal,root);
 if(writeNewProposal)await writeFile(path,sql,{flag:'wx'});
 else assert.equal(await readFile(path,'utf8'),sql);
 return Object.freeze({predecessorVersion:171,predecessorRegistrySha256:base.migrationRegistrySha256,sourceSchemaVersion:172,migrationVersion:version,migrationName:name,proposal,sha256:hash(sql),bodies,registered:false,normalRuntimeEnabled:false,productionActivation:false});
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await assemblePeriodClosing172Runtime({writeNewProposal:process.argv.includes('--write-new-proposal')})));
