import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {readCustomerCsv} from './customer-fixture.ts';

// Independent neutral CSV reader; expected amounts come from the one actual
// report response loaded by the screen, not the CSV writer or a second query.
export async function verifyIncomeDetailCsvReconciliation(directory,downloads,source){
 const totals={};
 for(const [kind,name]of [['revenue','revenue and other income'],['expenses','recorded expenses']]){
  const download=downloads.find(row=>row.report===name);assert(download);
  const rows=readCustomerCsv(await readFile(join(directory,download.filename),'utf8'));
  const header=rows.findIndex(row=>row[0]==='Section'&&row[1]==='Account ID');assert(header>=0);
  const records=rows.slice(header+1).filter(row=>row[1]!==''),expected=source.rows.filter(row=>kind==='expenses'?row.section==='expense':row.section!=='expense');
  assert.equal(records.length,expected.length);assert.equal(new Set(records.map(row=>row[1])).size,expected.length);
  let total=0n;
  for(const original of expected){
   const row=records.find(row=>row[1]===original.accountId);assert(row);assert.equal(row.length,9);
   const presented=(kind==='expenses'?-1n:1n)*BigInt(original.incomeCents);total+=presented;
   assert.deepEqual(row.slice(2),[original.code,original.name,original.active?'Active':'Archived',original.debitCents,original.creditCents,original.incomeCents,String(presented)]);
  }
  assert.equal(rows.at(-1)[8],String(total));
  for(const [key,value]of [['Business ID',source.businessId],['Observed UTC',source.observedAt],['Time zone',source.timeZone],['Units',source.currency]])assert(rows.some(row=>row[0]===key&&row[1]===value));
  assert.equal(rows.find(row=>row[0]==='From'&&row[1]==='Through')?.[4],'Observed UTC');
  totals[kind]=total;
 }
 assert.equal(totals.revenue-totals.expenses,BigInt(source.netIncomeCents));
 return {sourceSnapshotReconciled:true,revenueCents:String(totals.revenue),expenseCents:String(totals.expenses),netIncomeCents:source.netIncomeCents};
}
