import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {command,issue} from './invoice-outstanding-fixture.mjs';

// Reuse genuine job completion/invoice issue and ordinary expense commands.
// The optional report scenario must prove nonzero money, not empty totals.
export async function seedIncomeDetailPostedFixture({admin,web,finance,owner,service}){
 const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>command(finance,name,args);
 const today=(await admin.query("SELECT (statement_timestamp() AT TIME ZONE timezone)::date::text AS value FROM crest.businesses WHERE id=$1",[owner.business])).rows[0].value;
 if(today.slice(0,7)!=='2026-07')assert.equal((await run('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:today.slice(0,7)+'-01',reason:'Synthetic current posted-report period'}])).state,'committed');
 const invoice=await issue({admin,web,finance,owner,service,today,existingAccounting:true});assert.equal(invoice.totalCents,'25000');
 const account=randomUUID();assert.equal((await run('save_finance_account',[...auth(),randomUUID(),1,account,'0',{identity:{code:'5998',accountType:'expense',normalSide:'debit',controlKind:null,reportRole:'expense'},name:'Synthetic report supplies',active:true,reason:null}])).state,'committed');
 const mapping=await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),'category_supplies','0',account,'2026-01-01','Synthetic report source classification']);assert.equal(mapping.state,'committed');
 const channel=(await admin.query("SELECT channel_id AS id FROM crest.money_channel_versions WHERE business_id=$1 AND kind='bank' AND ownership_scope='dedicated_business' AND provider_namespace='synthetic-bank' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0]?.id;assert(channel);
 const expense=randomUUID(),posting=randomUUID();assert.equal((await command(web,'save_expense',[...auth(),randomUUID(),expense,'0',{paidOn:today,amountCents:'789',currency:'USD',category:'supplies',description:'Synthetic nonzero report supplies',vendor:'Synthetic supplier',paymentMethod:'bank',reference:null,notes:null,voided:false,changeReason:null}])).state,'committed');
 const result=await run('post_fictional_same_day_expense',[...auth(),randomUUID(),posting,expense,'1',channel,'1',mapping.receipt.id,today,today,'none','0',null,'Synthetic missing receipt; actual bank debit retained',null,'Synthetic explicit nonzero report posting',{namespace:'synthetic.report',id:posting,rawReference:'Synthetic report supplies debit'}]);assert.equal(result.state,'committed');
 return {fromOn:'2026-06-01',throughOn:today,revenueCents:'25000',expenseCents:'789',netIncomeCents:'24211'};
}
