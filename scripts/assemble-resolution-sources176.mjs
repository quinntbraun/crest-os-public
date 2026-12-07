import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {unclassified174Identity} from '../src/tooling/unclassified174-identity.ts';
import {currentAccounting175Identity} from '../src/tooling/current-accounting175-identity.ts';
import {resolutionReference176Identity} from '../src/tooling/resolution-reference176-identity.ts';

export async function assembleResolutionSources176(){
 const frozen=JSON.parse(await readFile(new URL('../tests/support/registered173-migration-checksums.json',import.meta.url),'utf8'));
 const prior=[...frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity],current=[...prior,resolutionReference176Identity];assert.equal(prior.length,175);
 const body=await readFile(new URL('../planning/proposals/unclassified_resolution_sources176.sql',import.meta.url),'utf8');
 const sql=`RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $resolution_source176_predecessor$
DECLARE history jsonb; observed_count integer; observed_sha text;
BEGIN
 SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) INTO history FROM(SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177) bounded;
 IF history IS DISTINCT FROM $prior$${JSON.stringify(prior)}$prior$::jsonb AND history IS DISTINCT FROM $current$${JSON.stringify(current)}$current$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_SOURCE176_PREDECESSOR_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO observed_count,observed_sha FROM(${unclassified173RoutineIdentitySql}) catalog;
 IF observed_count<>2097 OR observed_sha<>'275f0bd5b96473cb117dad93e1f175fece1c80ad3c24c0578affee0a52a01aa1' OR has_schema_privilege('crest_finance_account_owner','crest_commands','CREATE') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RESOLUTION_SOURCE176_PREDECESSOR_REQUIRED';END IF;
END $resolution_source176_predecessor$;
${body}`;
 return Object.freeze({sql,sha256:createHash('sha256').update(sql).digest('hex'),registered:false,productionActivation:false});
}
