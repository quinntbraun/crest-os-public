import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {unclassifiedBusinessSourceInventory} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {verifyUnclassifiedEmbeddedFeeHash} from '../../src/bookkeeping/unclassified-embedded-fee-hash.ts';

const names=['crest.financial_events','crest.journal_entries','crest.journal_lines','crest.account_mapping_versions'];
const omitted=[['owner_settlement_id','owner_funding_correction_id','owner_capital_return_reversal_id','owner_actual_capital_return_id'],[],['custody_movement_id','owner_opening_obligation_id'],[]];
const id='11111111-1111-4111-8111-111111111111';
function fixture(){return names.map(name=>{
 const descriptor=unclassifiedBusinessSourceInventory.find(source=>source.source===name)!;
 const row:Record<string,string|null>=Object.fromEntries(descriptor.columns.map(column=>[column,null]));
 const types:Record<string,string>=Object.fromEntries(descriptor.columns.map(column=>[column,'text']));
 row.id=id;types.id='uuid';
 if(name==='crest.journal_lines'){row.debit_cents='9007199254740993';types.debit_cents='bigint';}
 return {source:{columns:descriptor.columns,types},row};
});}
function fingerprint(inputs:ReturnType<typeof fixture>,predecessor=false){
 const rows=inputs.map(({row},index)=>{
  const result:Record<string,unknown>={...row};
  for(const column of omitted[index]!)delete result[column];
  if(index===2)result.debit_cents=BigInt(row.debit_cents!);
  if(predecessor&&(index===0||index===2))delete result.unclassified_money_item_id;
  return result;
 });
 return createHash('sha256').update(postgresJsonb(rows)).digest('hex');
}
describe('held173 embedded fee fingerprint compatibility',()=>{
 it('checks the complete new row representation without rounding bigint cents',()=>{
  const input=fixture();expect(verifyUnclassifiedEmbeddedFeeHash(input,fingerprint(input))).toBe('current173');
 });
 it('retains a predecessor fingerprint only when both additive links are null',()=>{
  const input=fixture(),hash=fingerprint(input,true);
  expect(verifyUnclassifiedEmbeddedFeeHash(input,hash)).toBe('predecessor');
  for(const index of [0,2]){const changed=structuredClone(input);changed[index]!.row.unclassified_money_item_id=id;expect(()=>verifyUnclassifiedEmbeddedFeeHash(changed,hash)).toThrow();}
 });
 it.each([0,1,2,3])('rejects changed retained rows at position %s',index=>{
  const input=fixture(),hash=fingerprint(input);input[index]!.row.id='22222222-2222-4222-8222-222222222222';
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(input,hash)).toThrow();
 });
 it('refuses non-null historically omitted owner fields',()=>{
  const input=fixture();input[0]!.row.owner_settlement_id=id;
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(input,fingerprint(input))).toThrow();
 });
 it('refuses reordered, missing, unknown or altered source vocabularies',()=>{
  const input=fixture(),hash=fingerprint(input);
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(input.slice(1),hash)).toThrow();
  expect(()=>verifyUnclassifiedEmbeddedFeeHash([...input].reverse(),hash)).toThrow();
  const changed=structuredClone(input);changed[0]!.source.columns=[...changed[0]!.source.columns,'unknown'];changed[0]!.source.types.unknown='text';changed[0]!.row.unknown=null;
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(changed,hash)).toThrow();
 });
 it('refuses incomplete row/type dictionaries and malformed fingerprints',()=>{
  const input=fixture(),hash=fingerprint(input),changed=structuredClone(input);delete changed[0]!.source.types.id;
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(changed,hash)).toThrow();
  delete input[0]!.row.id;expect(()=>verifyUnclassifiedEmbeddedFeeHash(input,hash)).toThrow();
  expect(()=>verifyUnclassifiedEmbeddedFeeHash(fixture(),'0'.repeat(63))).toThrow();
 });
});
