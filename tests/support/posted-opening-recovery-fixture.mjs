// Synthetic registered144 recovery point with all retained opening source classes.
// Uses the same business commands as the independently accepted opening journey.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {seedOpeningBalanceDetails} from './opening-balance-details-seed.mjs';
const doc=reference=>({reference,sha256:'a'.repeat(64)});
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args.map(value=>Array.isArray(value)?JSON.stringify(value):value))).rows[0].value;}
async function transaction(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function seedPostedOpeningRecovery({admin,web,finance,owner,additionalCustodyCash=false}){
 await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
 const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
  const secondCustomer=randomUUID();await transaction(web,()=>command(web,'save_customer',[...auth(),randomUUID(),1,secondCustomer,'0',{displayName:'Second synthetic opening customer',phone:null,email:null,contactPreference:null,outreachOptOut:false,notes:null,customerSince:null,archived:false,archiveReason:null}]));
  const details=await seedOpeningBalanceDetails({finance,admin,owner,freshIds:true,save:false,accountCodes:['1030','1010','1020','1060','1070','2100','2500','2350','1500','1590','1150','1990','2990']});
  const accounts={};
  for(const[purpose,code,accountType,normalSide,controlKind,reportRole]of[
   ['ar','1100','asset','debit','ar','receivable'],['customer_funds','2000','liability','credit','customer_funds','customer_funds'],
   ['payable','2200','liability','credit','payable','payable'],['opening_equity','3000','equity','credit',null,'equity'],
  ]){
   const id=randomUUID();accounts[purpose]=id;
   await run('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:'Synthetic '+purpose,active:true,reason:null}]);
   await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,'2026-01-01','Synthetic opening mapping']);
  }
  const bank=details.input.items.find(item=>item.kind==='transfer_transit').detail.originAccountId,channel=randomUUID();
  await run('save_money_channel',[...auth(),randomUUID(),channel,'0',{identity:{accountId:bank,kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic-bank',maskedSuffix:'1403'},label:'Synthetic bank',effectiveFrom:'2026-01-01',ownershipEvidence:'Synthetic ownership',openingState:'unknown',openingOn:null,openingCents:null,openingEvidence:null,active:true,reason:'Synthetic source inventory'}]);
  const openingDeposit={...doc('Synthetic opening uncleared deposit'),cents:'300'},openingWithdrawal={...doc('Synthetic opening uncleared withdrawal'),cents:'-100'};
  const unknown={state:'unknown',evidence:null,note:'Itemized sources retained below'},worksheet={cutoverOn:'2026-06-01',cutoverAt:'2026-06-01T00:00:00Z',source:doc('Synthetic complete opening source'),equityBasis:'Synthetic prospective balance sheet',banks:[{channelId:channel,channelVersion:'1',state:'verified',statementCents:'9800',bookCents:'10000',evidence:doc('Synthetic bank balance'),timing:[openingDeposit,openingWithdrawal],note:'Synthetic reconciled balance'}],controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(key=>[key,unknown]))};
  await run('save_fictional_opening_worksheet',[...auth(),randomUUID(),'0',worksheet]);
  await run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','0',details.evidence]);
  const ar={customerId:owner.customer,legacyReference:'SYNTHETIC-AR',scope:'Synthetic historical service',chargedOn:'2026-05-01',originalDueOn:'2026-06-10',originalCents:'20000',remainingCents:'15000',chargeEvidence:doc('Synthetic original invoice'),reductions:[{kind:'payment',appliedOn:'2026-05-02',amountCents:'5000',evidence:doc('Synthetic payment before cutover')}],taxEvidence:null};
  const secondAr={...ar,customerId:secondCustomer,legacyReference:'SYNTHETIC-AR-2',originalCents:'3000',remainingCents:'3000',reductions:[]};
  await run('save_fictional_opening_ar_schedule',[...auth(),randomUUID(),'1','0',[ar,secondAr],'Synthetic remaining invoices']);
  const root={rootId:randomUUID(),sourceNamespace:'synthetic.receipts',externalId:'OPENING-RECEIPT',receivedOn:'2026-05-01',receivedCents:'8000',receiptEvidence:doc('Synthetic receipt'),reductions:[{kind:'application',reference:'SYNTHETIC-OLD-JOB',occurredOn:'2026-05-02',amountCents:'3000',evidence:doc('Synthetic historical application')}],items:[{itemId:randomUUID(),customerId:owner.customer,heldCents:'3000',obligationEvidence:doc('Synthetic obligation'),refundableCeilingCents:'3000',refundEvidence:doc('Synthetic refund ceiling')},{itemId:randomUUID(),customerId:secondCustomer,heldCents:'2000',obligationEvidence:doc('Synthetic second obligation'),refundableCeilingCents:'1000',refundEvidence:doc('Synthetic second refund ceiling')}]};
  await run('save_fictional_opening_funds_schedule',[...auth(),randomUUID(),'1','0',[root],'Synthetic held funds']);
  const bill={billId:randomUUID(),sourceNamespace:'synthetic.bills',externalId:'OPENING-BILL',vendor:'Synthetic supplier',purpose:'Historical supplies',incurredOn:'2026-05-01',originalDueOn:null,unknownDueReason:'Original due date unavailable',originalCents:'2000',remainingCents:'2000',billEvidence:doc('Synthetic supplier bill'),reductions:[],taxEvidence:null};
  const secondBill={...bill,billId:randomUUID(),externalId:'OPENING-BILL-2',vendor:'Another synthetic supplier',originalCents:'3000',remainingCents:'3000'};
  await run('save_fictional_opening_payables_schedule',[...auth(),randomUUID(),'1','0',[bill,secondBill],'Synthetic supplier obligations']);
  await run('configure_fictional_invoice_setup',[...auth(),randomUUID(),{kind:'accounting_period',startsOn:'2026-06-01',reason:'Synthetic approved opening period'}]);
  const period=(await admin.query('SELECT id FROM crest.accounting_periods WHERE business_id=$1',[owner.business])).rows[0].id;

 let cashCustodyChannelId=null;
 if(additionalCustodyCash){
  const accountId=randomUUID();cashCustodyChannelId=randomUUID();
  await run('save_finance_account',[...auth(),randomUUID(),1,accountId,'0',{identity:{code:'1070.cash',accountType:'asset',normalSide:'debit',controlKind:'owner_custody',reportRole:'owner_custody'},name:'Synthetic business cash held by owner',active:true,reason:null}]);
  await run('save_money_channel',[...auth(),randomUUID(),cashCustodyChannelId,'0',{identity:{accountId,kind:'cash',ownershipScope:'mixed_personal',providerNamespace:null,maskedSuffix:null},label:'Synthetic business cash held by owner',effectiveFrom:'2026-01-01',ownershipEvidence:'Synthetic verified owner cash custody',openingState:'unknown',openingOn:null,openingCents:null,openingEvidence:null,active:true,reason:'Synthetic explicitly reviewed cash custody'}]);
 }
 const revisions=['1','1','1','1','0','1'],cutover=randomUUID(),context=await run('review_fictional_opening_journal_context_v5',[...auth(),...revisions]);
 const reviews=context.accountSummaries.filter(row=>row.accountId!==accounts.opening_equity).map(row=>({accountId:row.accountId,state:row.sourceCount?'verified':'verified_zero',netDebitCents:row.netDebitCents,evidence:doc('Synthetic recovery account review')}));
 const resolved=await run('resolve_fictional_opening_journal_sources',[...auth(),...revisions,cutover,reviews]),preview=await run('prepare_fictional_opening_posting',[...auth(),...revisions,cutover,reviews]);
 assert.equal(resolved.fullSourceClosureVerified,true);assert(preview.components.some(row=>row.kind==='customer_funds'));assert(preview.components.some(row=>row.kind==='receivable'));assert(preview.components.some(row=>row.kind==='supplier_payable'));
 const approved=await run('approve_fictional_opening_journal',[...auth(),randomUUID(),...revisions,cutover,reviews,resolved.materialSha256,preview.plan.planSha256,{d02:true,d12:true,evidence:doc('Synthetic recovery approval'),reason:'Approve synthetic recovery fixture only'}]);
 const posted=await run('post_fictional_opening_journal',[...auth(),randomUUID(),approved.receipt.approvalId,resolved.materialSha256,preview.plan.planSha256,period,'0','Post the synthetic recovery opening']);assert.equal(posted.receipt.posted,true);
 assert.equal((await admin.query("SELECT count(*)::integer AS n FROM crest.financial_events WHERE business_id=$1 AND template='P27'",[owner.business])).rows[0].n,1);
 return {cashCustodyChannelId,businessId:owner.business,cutoverId:cutover,journalDebitCents:preview.plan.totalDebitCents};
}
