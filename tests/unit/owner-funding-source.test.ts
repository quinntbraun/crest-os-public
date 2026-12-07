import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {captureOwnerFundingCandidateSource,formatOwnerFundingCandidateSource} from '../../src/bookkeeping/owner-funding-source.ts';
import {captureOwnerCustodyCandidateSource,formatOwnerCustodyCandidateSource} from '../../src/bookkeeping/owner-custody-source.ts';
import {ownerFundingBusinessSourceInventory} from '../../src/bookkeeping/owner-funding-source-columns.ts';
import {ownerCustodyBusinessSourceInventory} from '../../src/bookkeeping/owner-custody-source-columns.ts';
import {currentBusinessInventoryForProfile} from '../../src/security/current-business-source-inventory.ts';
const business='10000000-0000-4000-8000-000000000001',release='a'.repeat(40),token='b'.repeat(64);
const reader=(inventory:typeof ownerFundingBusinessSourceInventory,alter:(page:Record<string,unknown>)=>void=()=>{})=>async(_sql:string,args:unknown[])=>{
 const source=inventory.find(item=>item.source===args[1]);if(!source)throw Error('unexpected source');
 const page:Record<string,unknown>={schemaVersion:1,businessId:business,source:source.source,snapshotToken:token,observedAt:'2026-11-27T08:00:00.000000Z',columns:source.columns,types:Object.fromEntries(source.columns.map(column=>[column,'text'])),primaryKey:[source.columns[0]],rows:[],nextCursor:null};alter(page);return [{page}];
};
it('keeps old custody columns fixed and declares every expanded source explicitly',()=>{
 expect(ownerCustodyBusinessSourceInventory).toHaveLength(205);expect(ownerFundingBusinessSourceInventory).toHaveLength(208);expect(new Set(ownerFundingBusinessSourceInventory.map(row=>row.source)).size).toBe(208);
 expect(ownerCustodyBusinessSourceInventory.find(row=>row.source==='crest.owner_contribution_lots')!.columns).not.toContain('source_correction_id');expect(ownerFundingBusinessSourceInventory.find(row=>row.source==='crest.owner_contribution_lots')!.columns).toContain('source_correction_id');
 expect(currentBusinessInventoryForProfile('crest.owner-funding-business-candidate.v1')).toBeUndefined();
});
it('separates candidate identities and refuses copied or crossed capture brands',async()=>{
 const funding=await captureOwnerFundingCandidateSource(business,reader(ownerFundingBusinessSourceInventory),()=>{}),custody=await captureOwnerCustodyCandidateSource(business,reader(ownerCustodyBusinessSourceInventory),()=>{});
 const output=formatOwnerFundingCandidateSource(funding,release),manifest=JSON.parse(output.manifest);expect(manifest).toMatchObject({sourceCount:208,vocabularyVersion:12,profile:'crest.owner-funding-business-source-candidate.v1',completeBackup:false,completePortableExport:false,postingIntegrityVerified:false});expect(Object.keys(output.files)).toHaveLength(213);
 expect(()=>formatOwnerCustodyCandidateSource(funding,release)).toThrow();expect(()=>formatOwnerFundingCandidateSource(custody,release)).toThrow();expect(()=>formatOwnerFundingCandidateSource({...funding},release)).toThrow();expect(()=>JSON.stringify(funding)).toThrow();
 const old=JSON.parse(formatOwnerCustodyCandidateSource(custody,release).manifest);expect(old).toMatchObject({sourceCount:205,vocabularyVersion:11,profile:'crest.owner-custody-business-source-candidate.v1'});
});
it('refuses missing new columns, cross-business rows and a changing snapshot',async()=>{
 await expect(captureOwnerFundingCandidateSource(business,reader(ownerFundingBusinessSourceInventory,page=>{if(page.source==='crest.owner_obligations')page.columns=ownerCustodyBusinessSourceInventory.find(row=>row.source===page.source)!.columns;}),()=>{})).rejects.toThrow();
 await expect(captureOwnerFundingCandidateSource(business,reader(ownerFundingBusinessSourceInventory,page=>{if(page.source==='crest.businesses')page.rows=[{id:'other'}];}),()=>{})).rejects.toThrow();
 let count=0;await expect(captureOwnerFundingCandidateSource(business,reader(ownerFundingBusinessSourceInventory,page=>{if(count++)page.snapshotToken='c'.repeat(64);}),()=>{})).rejects.toThrow();
});
