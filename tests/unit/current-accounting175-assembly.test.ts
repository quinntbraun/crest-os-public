import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {assembleUnclassified174} from '../../scripts/assemble-unclassified174.mjs';
import {currentAccounting175History,currentAccounting175Identity,currentAccounting175SourceProfile} from '../../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity,unclassified174SourceProfile} from '../../src/tooling/unclassified174-identity.ts';
import {unclassifiedOutflowSignatures} from '../../src/bookkeeping/unclassified-outflow-capability.ts';
import {assembleNativeExportStorage175} from '../../scripts/assemble-native-export-storage175.mjs';
import {assembleNativeExportStorage173} from '../../scripts/assemble-native-export-storage173.mjs';

async function history(){const frozen=JSON.parse(await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8'));return [...frozen.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];}
it('recognizes only the complete exact175 history, retaining the frozen predecessor',async()=>{
 const rows=await history();expect(currentAccounting175History(rows)).toBe(true);
 for(const value of [null,undefined,[],rows.slice(0,174),[...rows,{version:'20270531185600',name:'future'}]])expect(currentAccounting175History(value)).toBe(false);
 for(const index of [0,172,173,174])for(const field of ['version','name'] as const){const changed=rows.map(row=>({...row}));changed[index]![field]+='_altered';expect(currentAccounting175History(changed)).toBe(false);}
 expect(currentAccounting175History([...rows.slice(1),rows[0]!])).toBe(false);
});
it('preserves all174 bytes and binds its separately measured fixed-search-path identity',async()=>{
 const predecessor=await assembleUnclassified174(),candidate=await assembleCurrentAccounting175();
 expect(predecessor.sha256).toBe(unclassified174SourceProfile.migrationSha256);expect(candidate.predecessorSha256).toBe(predecessor.sha256);
 expect(candidate.predecessorGuardSql).toContain('SET LOCAL search_path=pg_catalog;');expect(candidate.predecessorGuardSql).toContain("actual_count<>2085 OR actual_sha256<>'4100b59d11e5a8784ae9c8f2117b1398b1fc5e1e3b84d21db321d8805aec8592'");
 expect(candidate.sha256).toBe(createHash('sha256').update(candidate.sql).digest('hex'));
 expect(candidate.sha256).toBe(currentAccounting175SourceProfile.migrationSha256);expect(currentAccounting175SourceProfile.registered).toBe(false);
 const registry=JSON.parse(await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8'));expect(registry.migrations).toHaveLength(173);
 expect(candidate.sourceSchemaVersion).toBe(174);expect(candidate.targetSchemaVersion).toBe(175);expect(candidate.normalRuntimeRegistered).toBe(false);expect(candidate.productionActivation).toBe(false);expect(candidate.completeBackup).toBe(false);
});
it('reuses current export and report protocols with an explicit new version and closed permissions',async()=>{
 const candidate=await assembleCurrentAccounting175();
 expect(candidate.sql).toContain('request_current_source_export_v18_for_execution');expect(candidate.sql).toContain('149,170,173,175)');expect(candidate.sql).not.toContain('149,170,173,174,175)');
 expect(candidate.sql).toContain('j.source_schema_version IN(173,175)');
 for(const signature of unclassifiedOutflowSignatures.slice(1))expect(candidate.sql).toContain('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview;');
 expect(candidate.sql).toContain('SET LOCAL ROLE crest_schema_owner;\nGRANT CREATE ON SCHEMA crest_private TO crest_native_export_owner;\nRESET ROLE;\nSET LOCAL ROLE crest_native_export_owner;');
 expect(candidate.sql).toContain('RESET ROLE;\nSET LOCAL ROLE crest_schema_owner;\nREVOKE CREATE ON SCHEMA crest_private FROM crest_native_export_owner;\nRESET ROLE;');
 expect(candidate.sql).toContain('CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_outflow_runtime_history');expect(candidate.sql).toContain('LIMIT 176');
 expect(candidate.sql).toContain('ORDER BY version LIMIT 176) bounded_history');expect(candidate.sql).not.toContain('ORDER BY version LIMIT 175) bounded_history');
});
it('retains every native provider policy and authority check while advancing only its exact identity',async()=>{
 const candidate=await assembleNativeExportStorage175(),previous=await assembleNativeExportStorage173(),original=await readFile(new URL('../../'+previous.proposal,import.meta.url),'utf8'),rows=await history(),prior=JSON.parse(await readFile(new URL('../../planning/CURRENT173_ROUTINE_SQL_IDENTITY.json',import.meta.url),'utf8'));
 const restored=candidate.sql.replace(JSON.stringify(rows),JSON.stringify(rows.slice(0,173))).replace('observed_count<>2087','observed_count<>1964').replace('25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0',prior.routineSqlSha256).replace('exact accounting export core175 only','exact current-closing export core173 only');
 expect(restored).toBe(original);expect(candidate.predecessorSha256).toBe(previous.sha256);expect(candidate.registered).toBe(false);expect(candidate.productionActivation).toBe(false);
});
