import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {captureOwnerOpeningCandidateSource,formatOwnerOpeningCandidateSource} from '../../src/bookkeeping/owner-opening-source';
import {formatOwnerReturnCandidateSource} from '../../src/bookkeeping/owner-return-source';
import {ownerOpeningBusinessSourceInventory} from '../../src/bookkeeping/owner-opening-source-columns';
import {ownerReturnBusinessSourceInventory} from '../../src/bookkeeping/owner-return-source-columns';
import {ownerOpeningInstanceSourceInventory} from '../../src/tooling/owner-opening-source-inventory';
import {ownerReturnInstanceSourceInventory} from '../../src/tooling/owner-return-source-inventory';
import {currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory';
const business='10000000-0000-4000-8000-000000000001';
it('preserves older physical projections and every credential exclusion',()=>{expect(ownerOpeningBusinessSourceInventory).toHaveLength(210);expect(ownerOpeningInstanceSourceInventory).toHaveLength(232);expect(ownerReturnBusinessSourceInventory.find(s=>s.source==='crest.owner_obligations')!.columns).not.toContain('source_opening_component_id');for(const old of ownerReturnInstanceSourceInventory)expect(ownerOpeningInstanceSourceInventory.find(s=>s.source===old.source)!.excluded).toEqual(old.excluded);expect(currentBusinessInventoryForProfile('crest.owner-opening-business-candidate.v1')).toBeUndefined();});
it('uses a separate page/profile/brand and refuses omitted journal provenance',async()=>{
 const reader=(omit=false)=>async(sql:string,args:unknown[])=>{expect(sql).toContain('business_source_page_v14');const d=ownerOpeningBusinessSourceInventory.find(d=>d.source===args[1])!,columns=omit&&d.source==='crest.journal_lines'?ownerReturnBusinessSourceInventory.find(s=>s.source===d.source)!.columns:d.columns;return [{page:{schemaVersion:1,businessId:business,source:d.source,snapshotToken:'a'.repeat(64),observedAt:'2026-11-27T08:00:00.000000Z',columns,types:Object.fromEntries(columns.map(c=>[c,'text'])),primaryKey:[columns[0]],rows:[],nextCursor:null}}];};
 const capture=await captureOwnerOpeningCandidateSource(business,reader(),()=>{}),output=formatOwnerOpeningCandidateSource(capture,'b'.repeat(40));expect(JSON.parse(output.manifest)).toMatchObject({sourceCount:210,vocabularyVersion:14,completeBackup:false,postingIntegrityVerified:false});expect(()=>formatOwnerReturnCandidateSource(capture,'b'.repeat(40))).toThrow();expect(()=>formatOwnerOpeningCandidateSource({...capture},'b'.repeat(40))).toThrow();await expect(captureOwnerOpeningCandidateSource(business,reader(true),()=>{})).rejects.toThrow();
});
