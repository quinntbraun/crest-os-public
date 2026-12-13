import {expect,it} from 'vitest';
import {parseOpeningLedgerSource} from '../../src/bookkeeping/opening-ledger-source-contract';
import {openingSourceCsvRows,openingLedgerMoney} from '../../src/client/opening-ledger-export';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const value={state:'ready',schemaVersion:1,businessId:id(1),componentId:id(2),cutoverId:id(3),openedOn:'2026-06-01',kind:'receivable',
 sourceId:id(4),sourceItemId:id(5),sourceVersion:'1',sourceSha256:'a'.repeat(64),accountId:id(6),debitCents:'15000',creditCents:'0',
 reference:'OLD-CHARGE',description:'Original customer balance',documents:[{reference:'Original service record',sha256:'b'.repeat(64)}]};
const parse=(input:unknown)=>parseOpeningLedgerSource(input,id(1),id(2),'a'.repeat(64));
it('renders credit-side and large signed balances without coercing cents through Number',()=>{
 expect(openingLedgerMoney('-10000')).toBe('−$100.00');expect(openingLedgerMoney('0')).toBe('$0.00');
 expect(openingLedgerMoney('-9007199254740993')).toBe('−$90071992547409.93');expect(()=>openingLedgerMoney('-0')).toThrow();
});
it('preserves original evidence identity, exact posted cents and document hashes in the reference download',()=>{
 const source=parse(value);expect(source.state).toBe('ready');if(source.state!=='ready')throw Error();
 const rows=openingSourceCsvRows(source);expect(rows).toContainEqual(['Debit cents','15000']);expect(rows).toContainEqual(['Component ID',id(2)]);
 expect(rows).toContainEqual(['Original service record','b'.repeat(64)]);expect(parse({state:'absent'})).toEqual({state:'absent'});
});
it('refuses crossed scope, component/hash, unexpected fields and incomplete document evidence',()=>{
 for(const input of [{...value,businessId:id(20)},{...value,componentId:id(20)},{...value,sourceSha256:'c'.repeat(64)},
  {...value,kind:'unknown'},{...value,debitCents:'0'},{...value,originalPaymentId:id(20)},
  {...value,documents:[...value.documents,...value.documents]},{...value,documents:[{reference:'Missing retained hash'}]}])expect(()=>parse(input)).toThrow();
});
