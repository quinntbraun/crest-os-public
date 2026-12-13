import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseOpeningProjection} from './opening-worksheet-contract.ts';
import {parseOpeningArStored} from './opening-receivables-schedule-contract.ts';
import {parseOpeningFundsStored} from './opening-funds-schedule-contract.ts';
import {parseOpeningPayablesStored} from './opening-payables-schedule-contract.ts';
import {parseOpeningAllocationsStored} from './opening-allocations-schedule-contract.ts';
import {parseOpeningBalanceDetailsStored} from './opening-balance-details-schedule-contract.ts';
import {parseFinanceAccount} from './finance-account-contract.ts';
import {openingSourceAccountRules} from './opening-source-account-rules.ts';
import {prepareOpeningJournalPlan} from './opening-journal-plan.ts';
import type {OpeningJournalInput} from './opening-journal-plan.ts';
import {parseOpeningJournalPrepare,parseOpeningJournalWorkspace,parseOpeningJournalPreview,openingJournalVersionKeys,OpeningJournalWorkspaceError} from './opening-journal-workspace-contract.ts';
import type {OpeningJournalPrepare,OpeningJournalVersions} from './opening-journal-workspace-contract.ts';
type Query=(text:string,values:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(v:unknown):asserts v{if(!v)throw new OpeningJournalWorkspaceError();}
function object(v:unknown){require(v!==null&&typeof v==='object'&&!Array.isArray(v));return v as Record<string,unknown>;}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));}

// One existing finance transaction selects every current saved head and then
// asks the registered fenced source resolver to recheck those exact versions.
// No journal, approval, operation or business record is written here.
export async function readOpeningJournalWorkspace(query:Query,args:unknown[],businessId:string,epoch:string){
 scope(args,businessId,epoch);
 const projection=parseOpeningProjection(await query('SELECT crest_commands.read_fictional_opening_worksheet('+authority+',$9::uuid,$10::date) AS result',[...args,epoch,null]),businessId,null);
 const worksheet=projection.worksheet;
 if(!worksheet)return parseOpeningJournalWorkspace({schemaVersion:1,businessId,recoveryEpoch:epoch,state:'needs_worksheet'},businessId,epoch);
 const base=[...args,epoch,worksheet.revision];
 const ar=parseOpeningArStored(await query('SELECT crest_commands.read_fictional_opening_ar_schedule('+authority+',$9::uuid,$10::bigint) AS result',base),businessId);
 const funds=parseOpeningFundsStored(await query('SELECT crest_commands.read_fictional_opening_funds_schedule('+authority+',$9::uuid,$10::bigint) AS result',base),businessId);
 const payables=parseOpeningPayablesStored(await query('SELECT crest_commands.read_fictional_opening_payables_schedule('+authority+',$9::uuid,$10::bigint) AS result',base),businessId);
 const allocations=parseOpeningAllocationsStored(await query('SELECT crest_commands.read_fictional_opening_allocations_schedule_v2('+authority+',$9::uuid,$10::bigint) AS result',base),businessId);
 const details=parseOpeningBalanceDetailsStored(await query('SELECT crest_commands.read_fictional_opening_balance_details_schedule('+authority+',$9::uuid,$10::bigint) AS result',base),businessId);
 require([ar,funds,payables,allocations,details].every(row=>row.worksheetRevisionId===worksheet.worksheetRevisionId));
 const versions:OpeningJournalVersions={worksheet:worksheet.revision,receivables:ar.schedule?.revision??'0',funds:funds.schedule?.revision??'0',payables:payables.schedule?.revision??'0',allocations:allocations.schedule?.receipt.revision??'0',details:details.schedule?.revision??'0'};
 const raw=object(await query('SELECT crest_commands.review_fictional_opening_journal_context_v5('+authority+',$9::uuid,$10::bigint,$11::bigint,$12::bigint,$13::bigint,$14::bigint,$15::bigint) AS result',[...args,epoch,...openingJournalVersionKeys.map(key=>versions[key])]));
 require(raw.profile==='crest.opening-journal-context-candidate.v5'&&raw.businessId===businessId&&raw.recoveryEpoch===epoch&&raw.worksheetRevisionId===worksheet.worksheetRevisionId&&raw.worksheetRevision===worksheet.revision&&Array.isArray(raw.accounts)&&raw.accounts.length<=2048&&Array.isArray(raw.accountSummaries)&&raw.accountSummaries.length===raw.accounts.length&&Array.isArray(raw.sourceDescriptors)&&raw.sourceDescriptors.length<=10000&&Array.isArray(raw.mappings));
 const accounts=raw.accounts.map(parseFinanceAccount),summaries=raw.accountSummaries.map(object),accountIds=new Set(accounts.map(row=>row.id));require(new Set(summaries.map(row=>row.accountId)).size===accounts.length);
 const groups=new Map(Object.keys(openingSourceAccountRules).map(kind=>[kind,0]));
 for(const descriptor of raw.sourceDescriptors){const row=object(descriptor);require(typeof row.kind==='string'&&groups.has(row.kind)&&typeof row.accountId==='string'&&accountIds.has(row.accountId));groups.set(row.kind,groups.get(row.kind)!+1);}
 const mappings=raw.mappings.map(object).filter(row=>row.purpose==='opening_equity');require(mappings.length<=1);
 const equity=accounts.find(row=>row.id===mappings[0]?.accountId&&row.code==='3000'&&row.accountType==='equity'&&row.normalSide==='credit'&&row.controlKind===null&&row.active);
 return parseOpeningJournalWorkspace({schemaVersion:1,businessId,recoveryEpoch:epoch,state:'review',versions,worksheetRevisionId:worksheet.worksheetRevisionId,cutoverOn:raw.cutoverOn,cutoverAt:raw.cutoverAt,timeZone:raw.timeZone,equityAccountId:equity?.id??null,financialEventCount:raw.financialEventCount,
  accounts:accounts.map(account=>{const summary=summaries.find(row=>row.accountId===account.id);require(summary);return {account,sourceCount:summary.sourceCount,netDebitCents:summary.netDebitCents};}),sources:[...groups].map(([kind,count])=>({kind,count}))},businessId,epoch);
}

export async function prepareOpeningJournalWorkspace(query:Query,args:unknown[],businessId:string,epoch:string,input:OpeningJournalPrepare){
 scope(args,businessId,epoch);const request=parseOpeningJournalPrepare(input);
 const raw=await query('SELECT crest_commands.prepare_fictional_opening_posting('+authority+',$9::uuid,$10::bigint,$11::bigint,$12::bigint,$13::bigint,$14::bigint,$15::bigint,$16::uuid,$17::jsonb) AS result',[...args,epoch,...openingJournalVersionKeys.map(key=>request.versions[key]),request.cutoverId,JSON.stringify(request.reviews)]);
 require(exact(raw,['profile','businessId','sourceMaterialSha256','plan','components','componentsSha256','approvalRecorded','postingAuthorized','posted','completeOpening'])&&raw.profile==='crest.opening-posting-preview.v1'&&raw.businessId===businessId&&raw.approvalRecorded===false&&raw.postingAuthorized===false&&raw.posted===false&&raw.completeOpening===false&&Array.isArray(raw.components)&&raw.components.length<=10000);
 const returned=object(raw.plan),plan=prepareOpeningJournalPlan(returned.basis as OpeningJournalInput);require(isDeepStrictEqual(plan,returned)&&plan.basis.businessId===businessId&&plan.basis.cutoverId===request.cutoverId);
 const reviews=new Map(plan.basis.reviews.map(row=>[row.accountId,row]));require(reviews.size===request.reviews.length&&request.reviews.every(row=>isDeepStrictEqual(row,reviews.get(row.accountId))));
 const rows=new Map<string,{accountId:string;code:string;name:string;debitCents:bigint;creditCents:bigint;sourceLines:number}>(),componentTotals=new Map<string,{debit:bigint;credit:bigint}>(),accounts=new Map(plan.basis.accounts.map(row=>[row.id,row]));
 for(const line of plan.lines){const account=accounts.get(line.accountId);require(account);const row=rows.get(account.id)??{accountId:account.id,code:account.code,name:account.name,debitCents:0n,creditCents:0n,sourceLines:0};row.debitCents+=BigInt(line.debitCents);row.creditCents+=BigInt(line.creditCents);row.sourceLines++;rows.set(account.id,row);}
 for(const item of raw.components){const c=object(item);require(typeof c.accountId==='string'&&rows.has(c.accountId)&&typeof c.debitCents==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(c.debitCents)&&typeof c.creditCents==='string'&&/^(0|[1-9][0-9]{0,18})$/.test(c.creditCents));const total=componentTotals.get(c.accountId)??{debit:0n,credit:0n};total.debit+=BigInt(c.debitCents);total.credit+=BigInt(c.creditCents);componentTotals.set(c.accountId,total);}
 require(componentTotals.size===rows.size&&[...rows].every(([id,row])=>componentTotals.get(id)?.debit===row.debitCents&&componentTotals.get(id)?.credit===row.creditCents));
 return parseOpeningJournalPreview({schemaVersion:1,businessId,cutoverId:request.cutoverId,versions:request.versions,sourceMaterialSha256:raw.sourceMaterialSha256,planSha256:plan.planSha256,componentsSha256:raw.componentsSha256,componentCount:raw.components.length,totalDebitCents:plan.totalDebitCents,totalCreditCents:plan.totalCreditCents,zeroEffect:plan.zeroEffect,rows:[...rows.values()].sort((a,b)=>a.code.localeCompare(b.code)).map(row=>({...row,debitCents:row.debitCents.toString(),creditCents:row.creditCents.toString()})),negativeAccountIds:[...new Set((plan.negativeMoneyBalances??[]).map(row=>row.accountId))]},businessId,request);
}
