import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import type {CurrentBusinessRows} from '../../src/security/current-business-source';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
import {prepareCustodyIntervalMatchingClaimSources} from '../../src/bookkeeping/owner-custody-interval-matching-sources';
const scope={channelId:'channel',ownerId:'owner',accountId:'account'};
const slice={componentKind:'custody_movement',componentId:'movement',componentOffsetCents:'3',cents:'5'};
function fixture(){
 const tables:Record<string,Record<string,string|null>[]>={
  financial_events:[{id:'event',group_id:'g1',owner_settlement_id:'settlement',effective_on:'2026-07-01',payment_id:null},{id:'e2',group_id:'g2',owner_capital_return_reversal_id:'rev2'},{id:'e3',group_id:'g3',owner_capital_return_reversal_id:'rev3'}],
  atomic_finance_groups:[{id:'g1',commit_sequence:'1'},{id:'g2',commit_sequence:'2'},{id:'g3',commit_sequence:'3'}],
  owner_custody_movements:[{id:'movement',event_id:'event',channel_version_id:'version',flow:'external',direction:'decrease',cause:'capital_return',cents:'10',evidence_id:'evidence'}],
  money_channel_versions:[{id:'version',channel_id:'channel',owner_actor_id:'owner',account_id:'account',ownership_scope:'mixed_personal'}],
  owner_funding_splits:[],posted_expenses:[],money_account_fees:[],payments:[],fee_components:[],receipt_embedded_fees:[],
  owner_capital_return_reversals:[{id:'rev2',original_settlement_id:'settlement'},{id:'rev3',original_settlement_id:'settlement'}],
  owner_custody_range_movements:[
   {id:'b',movement_id:'movement',kind:'consume',offset_cents:'50',cents:'5',lot_id:'lot2'},
   {id:'a',movement_id:'movement',kind:'consume',offset_cents:'10',cents:'5',lot_id:'lot1'},
   {id:'r2',kind:'restore',restoration_of_id:'a',source_return_reversal_id:'rev2',event_id:'e2',offset_cents:'12',cents:'3',lot_id:'lot1'},
   {id:'r3',kind:'restore',restoration_of_id:'b',source_return_reversal_id:'rev3',event_id:'e3',offset_cents:'50',cents:'2',lot_id:'lot2'}
  ]
 };
 const capture={sources:Object.entries(tables).map(([name,rows])=>({source:'crest.'+name,rows}))} as unknown as CurrentBusinessRows;
 return {tables,read:prepareCustodyIntervalMatchingClaimSources(capture)};
}
it('replays lot coordinates at the saved finance watermark and merges adjacent correction ranges',()=>{
 const {read}=fixture();expect(read(slice,1n,scope).affectedRanges).toEqual([]);
 expect(read(slice,2n,scope)).toMatchObject({affectedCents:'2',affectedRanges:[{offsetCents:'3',cents:'2'}]});
 expect(read(slice,3n,scope)).toMatchObject({affectedCents:'4',affectedRanges:[{offsetCents:'3',cents:'4'}]});
});
it('anchors the current component hash to the actual source rather than supplied claims',()=>{
 const expected={id:'movement',eventId:'event',...scope,effectiveOn:'2026-07-01',signedCents:'-10',fundingElection:null,evidenceId:'evidence',receiptId:null,receiptBasis:null};
 expect(fixture().read(slice,3n,scope).currentSourceSha256).toBe(createHash('sha256').update(feeSourceJsonb(expected)).digest('hex'));
});
it('refuses foreign scope, future components and slices outside source capacity',()=>{
 const {read}=fixture();for(const call of [()=>read(slice,3n,{...scope,ownerId:'other'}),()=>read(slice,0n,scope),()=>read({...slice,cents:'8'},3n,scope)])expect(call).toThrow('CUSTODY_INTERVAL_MATCHING_SOURCE_REQUIRED');
});
it('refuses overlapping or out-of-lot corrections rather than manufacturing a clean result',()=>{
 for(const offset of ['11','9']){const {tables,read}=fixture();tables.owner_custody_range_movements!.push({id:'bad',kind:'restore',restoration_of_id:'a',source_return_reversal_id:'rev2',event_id:'e2',offset_cents:offset,cents:'2',lot_id:'lot1'});expect(()=>read(slice,3n,scope)).toThrow('CUSTODY_INTERVAL_MATCHING_SOURCE_REQUIRED');}
});
