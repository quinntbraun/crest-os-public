// Official restricted configuration/save commands, disposable fictional owner.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {fixture,boundary} from './opening-balance-details-fixture.mjs';
import {normalizeOpeningBalanceDetails} from '../../src/bookkeeping/opening-balance-details-contract.ts';
export async function seedOpeningBalanceDetails({finance,admin,owner,reuseConfiguredAccounts=false,freshIds=false,save=true,accountCodes=['1030','1010','1020','1060','1070','2200','2500','2300','1500','1590','1200','1990','2990']}){
 async function run(name,args){await finance.query('BEGIN');try{const value=(await finance.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args)).rows[0].value;await finance.query('COMMIT');return value;}catch(error){await finance.query('ROLLBACK');throw error;}}
 const auth=()=>[...owner.auth(),owner.epoch],f=fixture(),identities=new Map();
 const remap=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value)?identities.get(value)??(identities.set(value,randomUUID()),identities.get(value)):Array.isArray(value)?value.map(remap):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([key,item])=>[key,remap(item)])):value;
 if(freshIds){const changed=remap(f);Object.assign(f,changed);}
 const source=kind=>f.input.items.find(i=>i.kind===kind),codes=accountCodes;
 for(const[i,a]of f.accounts.entries()){
  a.code=codes[i];if(['wallet','cash','checks','transfer_transit'].includes(f.input.items[i].kind))a.reportRole='money';
  const {code,accountType,normalSide,controlKind,reportRole}=a;
  if(reuseConfiguredAccounts){const existing=(await admin.query('SELECT a.id,a.account_type,a.normal_side,a.control_kind,v.version::text FROM crest.accounts a JOIN LATERAL(SELECT version FROM crest.account_versions WHERE business_id=a.business_id AND account_id=a.id ORDER BY version DESC LIMIT 1)v ON true WHERE a.business_id=$1 AND a.code=$2',[owner.business,code])).rows[0];if(existing){assert.deepEqual([existing.account_type,existing.normal_side,existing.control_kind],[accountType,normalSide,controlKind]);a.id=existing.id;a.version=existing.version;source(f.input.items[i].kind).accountId=a.id;source(f.input.items[i].kind).accountVersion=a.version;continue;}}
  await run('save_finance_account',[...auth(),randomUUID(),1,a.id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:a.name,active:true,reason:null}]);
 }
 source('owner_custody').detail.ownerId=owner.actor;source('due_owner').detail.ownerId=owner.actor;source('wallet').amountCents='-9007199254740993';
 for(const[kind,scope,channelKind]of [['wallet','dedicated_business','wallet'],['owner_custody','mixed_personal','bank']]){
  const item=source(kind);await run('save_money_channel',[...auth(),randomUUID(),item.detail.channelId,'0',{
   identity:{accountId:item.accountId,kind:channelKind,ownershipScope:scope,providerNamespace:'fictional',maskedSuffix:'1234'},label:'Fictional recovery '+kind,effectiveFrom:'2026-01-01',ownershipEvidence:'Retained fictional ownership',openingState:'unknown',openingOn:null,openingCents:null,openingEvidence:null,active:true,reason:'Retain recovery fixture identity',
  }]);
 }
 await run('approve_finance_tax_profile',[...auth(),randomUUID(),'Fictional jurisdiction','tip',null,'0','2026-01-01','non_taxable',null,'Fictional classification','Retain recovery profile']);
 const profile=(await admin.query("SELECT id,version::text FROM crest.tax_profiles WHERE business_id=$1 AND jurisdiction='Fictional jurisdiction'",[owner.business])).rows[0];
 Object.assign(source('tax_liability').detail,{profileId:profile.id,profileVersion:profile.version});
 const bankIds=[randomUUID(),randomUUID()];
 for(const[i,id]of bankIds.entries()){
  if(reuseConfiguredAccounts){const existing=(await admin.query("SELECT id FROM crest.accounts WHERE business_id=$1 AND code=$2 AND account_type='asset' AND normal_side='debit' AND control_kind='bank'",[owner.business,'100'+i])).rows[0];if(existing){bankIds[i]=existing.id;continue;}}
  await run('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code:'100'+i,accountType:'asset',normalSide:'debit',controlKind:'bank',reportRole:'money'},name:'Fictional recovery bank '+i,active:true,reason:null}]);
 }
 Object.assign(source('transfer_transit').detail,{originAccountId:bankIds[0],destinationAccountId:bankIds[1]});
 const evidence=normalizeOpeningBalanceDetails(f.input,boundary,f.accounts);if(!save)return {input:f.input,evidence,receipt:null};
 const saved=await run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','0',evidence]);
 assert.equal(saved.state,'committed');assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.opening_balance_details_item_revisions WHERE business_id=$1',[owner.business])).rows[0].count,13);
 return {evidence,receipt:saved.receipt};
}
