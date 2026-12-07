import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {captureOwnerReturnCandidateSource,formatOwnerReturnCandidateSource} from '../../src/bookkeeping/owner-return-source';
import {captureOwnerFundingCandidateSource,formatOwnerFundingCandidateSource} from '../../src/bookkeeping/owner-funding-source';
import {ownerFundingBusinessSourceInventory} from '../../src/bookkeeping/owner-funding-source-columns';
import {ownerReturnBusinessSourceInventory} from '../../src/bookkeeping/owner-return-source-columns';
import {ownerReturnInstanceSourceInventory} from '../../src/tooling/owner-return-source-inventory';
import {ownerFundingInstanceSourceInventory} from '../../src/tooling/owner-funding-source-inventory';
import {currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory';
const business='10000000-0000-4000-8000-000000000001',release='a'.repeat(40);
const reader=(inventory:typeof ownerReturnBusinessSourceInventory,alter:(page:Record<string,unknown>)=>void=()=>{})=>async(sql:string,args:unknown[])=>{
 const source=inventory.find(item=>item.source===args[1]);if(!source)throw Error('unexpected source');expect(sql).toContain(inventory===ownerReturnBusinessSourceInventory?'business_source_page_v13':'business_source_page_v12');
 const page:Record<string,unknown>={schemaVersion:1,businessId:business,source:source.source,snapshotToken:'b'.repeat(64),observedAt:'2026-11-27T08:00:00.000000Z',columns:source.columns,types:Object.fromEntries(source.columns.map(column=>[column,'text'])),primaryKey:[source.columns[0]],rows:[],nextCursor:null};alter(page);return [{page}];
};
it('covers both new sources without changing older inventories or credential exclusions',()=>{
 expect(ownerReturnBusinessSourceInventory).toHaveLength(210);expect(ownerReturnInstanceSourceInventory).toHaveLength(232);expect(ownerFundingBusinessSourceInventory).toHaveLength(208);expect(ownerFundingInstanceSourceInventory).toHaveLength(230);
 for(const old of ownerFundingInstanceSourceInventory){const next=ownerReturnInstanceSourceInventory.find(row=>row.source===old.source)!;expect(next.excluded).toEqual(old.excluded);for(const excluded of old.excluded)expect(next.columns).not.toContain(excluded);}
 expect(ownerFundingBusinessSourceInventory.find(row=>row.source==='crest.financial_events')!.columns).not.toContain('owner_capital_return_reversal_id');expect(currentBusinessInventoryForProfile('crest.owner-return-business-candidate.v1')).toBeUndefined();
});
it('gives current candidates a distinct brand, profile and neutral import namespace',async()=>{
 const current=await captureOwnerReturnCandidateSource(business,reader(ownerReturnBusinessSourceInventory),()=>{}),prior=await captureOwnerFundingCandidateSource(business,reader(ownerFundingBusinessSourceInventory),()=>{}),output=formatOwnerReturnCandidateSource(current,release);
 expect(JSON.parse(output.manifest)).toMatchObject({sourceCount:210,vocabularyVersion:13,profile:'crest.owner-return-business-source-candidate.v1',completeBackup:false,completePortableExport:false,postingIntegrityVerified:false});expect(Object.keys(output.files)).toHaveLength(215);expect(Buffer.from(output.files['neutral_reimport.sql']!).toString()).toContain('CREATE SCHEMA "crest_return_candidate_source";');
 expect(()=>formatOwnerFundingCandidateSource(current,release)).toThrow();expect(()=>formatOwnerReturnCandidateSource(prior,release)).toThrow();expect(()=>formatOwnerReturnCandidateSource({...current},release)).toThrow();expect(()=>JSON.stringify(current)).toThrow();
});
it('refuses omitted correction columns and changed snapshot boundaries',async()=>{
 await expect(captureOwnerReturnCandidateSource(business,reader(ownerReturnBusinessSourceInventory,page=>{if(page.source==='crest.financial_events')page.columns=ownerFundingBusinessSourceInventory.find(row=>row.source===page.source)!.columns;}),()=>{})).rejects.toThrow();
 let calls=0;await expect(captureOwnerReturnCandidateSource(business,reader(ownerReturnBusinessSourceInventory,page=>{if(calls++)page.snapshotToken='c'.repeat(64);}),()=>{})).rejects.toThrow();
});
