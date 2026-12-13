import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {unclassified173RecoveryInventory} from '../../src/tooling/unclassified173-recovery-inventory.ts';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {unclassifiedInflowReturnRecoveryInventory as inventory,unclassifiedInflowReturnBusinessInventory as business,unclassifiedInflowReturnSource as added} from '../../src/tooling/unclassified-inflow-return-inventory.ts';
import {formatSourceCsvRows,readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {captureUnclassifiedInflowReturnReferences,captureUnclassifiedInflowReturnInventory} from '../../src/tooling/recovery-unclassified-inflow-return-inventory.ts';
import type {RecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease.ts';
it('retains every predecessor descriptor and exclusion and adds exactly one complete return source',()=>{
 expect(inventory).toHaveLength(253);expect(inventory.filter(source=>source.source!==added.source)).toEqual(unclassified173RecoveryInventory);expect(business.filter(source=>source.source!==added.source)).toEqual([...unclassifiedBusinessSourceInventory].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
 expect(added.columns).toHaveLength(24);expect(new Set(added.columns).size).toBe(24);expect(inventory.find(source=>source.source===added.source)?.excluded).toEqual([]);expect(Object.isFrozen(inventory)).toBe(true);expect(Object.isFrozen(added.columns)).toBe(true);
});
it('keeps request, source hashes, exact portions, versions and compact review in the export vocabulary',()=>{
 expect(added.columns).toEqual(expect.arrayContaining(['request','review_context','source_version','source_sha256','ranges','funding_origin_id','reverses_id','original_source_sha256','revision','unidentified_after','event_id','money_movement_id','evidence_id','operation_id','created_by','created_at']));
});
it.each(['9223372036854775807','0','Unicode Quinn’s\n"receipt", \\N',"'=SUM(1,2)",'=SUM(1,2)','@formula','-100','\\N'])('round-trips exact source text %s through the existing CSV codec',value=>{
 const row=Object.fromEntries(added.columns.map(column=>[column,column==='reverses_id'?null:value]));const formatted=formatSourceCsvRows(added.columns,[row]);expect(readCurrentBusinessCsv(formatted.bytes.toString('utf8'),added.columns,formatted.escapes)).toEqual([row]);
});
it('rejects forged snapshots before making any catalog or data query',async()=>{
 const query=vi.fn(),snapshot={databaseRole:'crest_backup_reader',query} as unknown as RecoveryBackupSnapshot;
 for(const check of [captureUnclassifiedInflowReturnReferences,captureUnclassifiedInflowReturnInventory])await expect(check(snapshot,AbortSignal.timeout(1000))).rejects.toThrow('UNCLASSIFIED_INFLOW_RETURN_INVENTORY_REVIEW_REQUIRED');expect(query).not.toHaveBeenCalled();
});
