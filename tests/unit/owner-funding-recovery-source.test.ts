import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {verifyFeeSourceIntegrity} from '../../src/bookkeeping/fee-source-integrity.ts';
import {ownerFundingBusinessSourceInventory} from '../../src/bookkeeping/owner-funding-source-columns.ts';
import {currentBusinessInventoryForProfile,currentBusinessBindingMatches} from '../../src/security/current-business-source-inventory.ts';
import type {CurrentBusinessRows} from '../../src/security/current-business-source.ts';
it('composes unchanged fee/transfer/period proof families for the explicit expanded candidate',()=>{
 const capture:CurrentBusinessRows={schemaVersion:1,profile:'crest.owner-funding-business-candidate.v1',businessId:'10000000-0000-4000-8000-000000000001',snapshotToken:'a'.repeat(64),observedAt:'2026-11-27T08:00:00.000000Z',recordCount:0,completePortableExport:false,completeBackup:false,sources:ownerFundingBusinessSourceInventory.map(row=>({...row,rows:[],types:Object.fromEntries(row.columns.map(column=>[column,'text'])),primaryKey:[row.columns[0]!]}))};
 const proof=verifyFeeSourceIntegrity(capture);expect(proof.sourceConsistencyVerified).toBe(true);expect(proof.ownerSettlements).toMatchObject({reimbursements:0,capitalReturns:0,settlementPostingSourcesVerified:true,sourceAuthorizationVerified:false,wholeLedgerCapacityReplayed:false});
 expect(currentBusinessInventoryForProfile(capture.profile)).toBeUndefined();expect(currentBusinessBindingMatches(capture.profile,150)).toBe(false);
 expect(()=>verifyFeeSourceIntegrity({...capture,profile:'unknown' as CurrentBusinessRows['profile']})).toThrow();
});
