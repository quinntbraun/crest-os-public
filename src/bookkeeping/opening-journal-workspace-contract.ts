import {customerUuid,customerVersion,customerDate,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseFinanceAccount,financeAccountReviewReason} from './finance-account-contract.ts';
import type {FinanceAccount} from './finance-account-contract.ts';
import {openingSourceAccountRules} from './opening-source-account-rules.ts';
export const openingJournalVersionKeys=['worksheet','receivables','funds','payables','allocations','details'] as const;
export const openingJournalReviewRefusals=['OPENING_EQUITY_MAPPING_REQUIRED','OPENING_SOURCE_ACCOUNT_REQUIRED','OPENING_SOURCE_ALLOCATION_REQUIRED','OPENING_SOURCE_CLASSIFICATION_REQUIRED','OPENING_SOURCE_CLOSURE_REQUIRED','OPENING_SOURCE_CONTROL_CONFLICT','OPENING_SOURCE_EQUITY_OVERFLOW','OPENING_SOURCE_MONEY_DUPLICATE','OPENING_SOURCE_REFUND_REVIEW_REQUIRED','OPENING_SOURCE_REVIEW_CONFLICT','OPENING_SOURCE_REVIEW_REQUIRED','OPENING_WORKSHEET_REVISION_CONFLICT','OPENING_RECEIVABLES_REVISION_CONFLICT','OPENING_FUNDS_REVISION_CONFLICT','OPENING_PAYABLES_REVISION_CONFLICT','OPENING_ALLOCATIONS_REVISION_CONFLICT','OPENING_BALANCE_DETAILS_REVISION_CONFLICT'] as const;
export class OpeningJournalReviewRefused extends Error{readonly reason:typeof openingJournalReviewRefusals[number];constructor(reason:typeof openingJournalReviewRefusals[number]){super('OPENING_JOURNAL_REVIEW_REFUSED');this.name='OpeningJournalReviewRefused';this.reason=reason;}}
export type OpeningJournalVersions=Readonly<Record<typeof openingJournalVersionKeys[number],string>>;
export type OpeningAccountReview=Readonly<{accountId:string;state:'verified'|'verified_zero'|'not_applicable';netDebitCents:string;evidence:Readonly<{reference:string;sha256:string}>}>;
export type OpeningJournalWorkspace=Readonly<{schemaVersion:1;businessId:string;recoveryEpoch:string;state:'needs_worksheet'}>|Readonly<{
 schemaVersion:1;businessId:string;recoveryEpoch:string;state:'review';versions:OpeningJournalVersions;worksheetRevisionId:string;
 cutoverOn:string;cutoverAt:string;timeZone:string;equityAccountId:string|null;financialEventCount:string;
 accounts:readonly Readonly<{account:FinanceAccount;sourceCount:number;netDebitCents:string}>[];
 sources:readonly Readonly<{kind:keyof typeof openingSourceAccountRules;count:number}>[];
}>;
export type OpeningJournalPrepare=Readonly<{versions:OpeningJournalVersions;cutoverId:string;reviews:readonly OpeningAccountReview[]}>;
export type OpeningJournalPreview=Readonly<{
 schemaVersion:1;businessId:string;cutoverId:string;versions:OpeningJournalVersions;sourceMaterialSha256:string;planSha256:string;
 componentsSha256:string;componentCount:number;totalDebitCents:string;totalCreditCents:string;zeroEffect:boolean;
 rows:readonly Readonly<{accountId:string;code:string;name:string;debitCents:string;creditCents:string;sourceLines:number}>[];
 negativeAccountIds:readonly string[];
}>;
export class OpeningJournalWorkspaceError extends Error{constructor(){super('OPENING_JOURNAL_WORKSPACE_REVIEW_REQUIRED');this.name='OpeningJournalWorkspaceError';}}
function require(v:unknown):asserts v{if(!v)throw new OpeningJournalWorkspaceError();}
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const count=(v:unknown,maximum=10000):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=maximum;
const cents=(v:unknown,signed=false):v is string=>typeof v==='string'&&(signed?/^(0|-?[1-9][0-9]{0,18})$/:/^(0|[1-9][0-9]{0,79})$/).test(v)&&(!signed||BigInt(v)>=-9223372036854775807n&&BigInt(v)<=9223372036854775807n);
export function parseOpeningJournalVersions(v:unknown):OpeningJournalVersions{
 require(exact(v,openingJournalVersionKeys)&&openingJournalVersionKeys.every(k=>customerVersion(v[k],k!=='worksheet'))&&v.worksheet!=='0');return Object.freeze({...v}) as OpeningJournalVersions;
}
export function parseOpeningAccountReviews(v:unknown):readonly OpeningAccountReview[]{
 require(Array.isArray(v)&&v.length<=2048);const seen=new Set<string>();
 return Object.freeze(v.map(row=>{
  require(exact(row,['accountId','state','netDebitCents','evidence'])&&customerUuid(row.accountId)&&!seen.has(row.accountId)&&['verified','verified_zero','not_applicable'].includes(row.state as string)&&cents(row.netDebitCents,true));
  require((row.state==='verified')===(row.netDebitCents!=='0')&&exact(row.evidence,['reference','sha256'])&&financeAccountReviewReason(row.evidence.reference)&&[...row.evidence.reference].length<=200&&hash(row.evidence.sha256));seen.add(row.accountId);
  return Object.freeze({...row,evidence:Object.freeze({...row.evidence})}) as OpeningAccountReview;
 }));
}
export function parseOpeningJournalPrepare(v:unknown):OpeningJournalPrepare{
 require(exact(v,['versions','cutoverId','reviews'])&&customerUuid(v.cutoverId));return Object.freeze({versions:parseOpeningJournalVersions(v.versions),cutoverId:v.cutoverId,reviews:parseOpeningAccountReviews(v.reviews)});
}
export function parseOpeningJournalWorkspace(input:unknown,businessId:string,recoveryEpoch:string):OpeningJournalWorkspace{
 require(customerUuid(businessId)&&customerUuid(recoveryEpoch)&&input!==null&&typeof input==='object'&&!Array.isArray(input));const v=input as Record<string,unknown>;
 const base=['schemaVersion','businessId','recoveryEpoch','state'];
 if(v.state==='needs_worksheet'){require(exact(v,base)&&v.schemaVersion===1&&v.businessId===businessId&&v.recoveryEpoch===recoveryEpoch);return Object.freeze({...v}) as OpeningJournalWorkspace;}
 require(exact(v,[...base,'versions','worksheetRevisionId','cutoverOn','cutoverAt','timeZone','equityAccountId','financialEventCount','accounts','sources'])&&v.schemaVersion===1&&v.state==='review'&&v.businessId===businessId&&v.recoveryEpoch===recoveryEpoch&&customerUuid(v.worksheetRevisionId)&&customerDate(v.cutoverOn)&&customerInstant(v.cutoverAt)&&typeof v.timeZone==='string'&&v.timeZone.length<=100&&(v.equityAccountId===null||customerUuid(v.equityAccountId))&&cents(v.financialEventCount));
 try{new Intl.DateTimeFormat('en-US',{timeZone:v.timeZone});}catch{throw new OpeningJournalWorkspaceError();}
 const versions=parseOpeningJournalVersions(v.versions);require(Array.isArray(v.accounts)&&v.accounts.length<=2048&&Array.isArray(v.sources)&&v.sources.length<=17);
 const ids=new Set<string>(),codes=new Set<string>(),kinds=new Set<string>();
 const accounts=v.accounts.map(row=>{require(exact(row,['account','sourceCount','netDebitCents'])&&count(row.sourceCount)&&cents(row.netDebitCents,true));const account=parseFinanceAccount(row.account);require(!ids.has(account.id)&&!codes.has(account.code));ids.add(account.id);codes.add(account.code);return Object.freeze({account,sourceCount:row.sourceCount,netDebitCents:row.netDebitCents});});
 require(v.equityAccountId===null||ids.has(v.equityAccountId));
 const sources=v.sources.map(row=>{require(exact(row,['kind','count'])&&typeof row.kind==='string'&&Object.hasOwn(openingSourceAccountRules,row.kind)&&!kinds.has(row.kind)&&count(row.count));kinds.add(row.kind);return Object.freeze({...row}) as {kind:keyof typeof openingSourceAccountRules;count:number};});
 require(accounts.reduce((n,row)=>n+row.sourceCount,0)===sources.reduce((n,row)=>n+row.count,0));
 return Object.freeze({...v,versions,accounts:Object.freeze(accounts),sources:Object.freeze(sources)}) as OpeningJournalWorkspace;
}
export function parseOpeningJournalPreview(v:unknown,businessId:string,request:OpeningJournalPrepare):OpeningJournalPreview{
 require(exact(v,['schemaVersion','businessId','cutoverId','versions','sourceMaterialSha256','planSha256','componentsSha256','componentCount','totalDebitCents','totalCreditCents','zeroEffect','rows','negativeAccountIds'])&&v.schemaVersion===1&&v.businessId===businessId&&v.cutoverId===request.cutoverId&&hash(v.sourceMaterialSha256)&&hash(v.planSha256)&&hash(v.componentsSha256)&&count(v.componentCount)&&cents(v.totalDebitCents)&&v.totalDebitCents===v.totalCreditCents&&typeof v.zeroEffect==='boolean');
 const versions=parseOpeningJournalVersions(v.versions);require(openingJournalVersionKeys.every(k=>versions[k]===request.versions[k])&&Array.isArray(v.rows)&&v.rows.length<=2048&&Array.isArray(v.negativeAccountIds)&&v.negativeAccountIds.length<=2048);
 const ids=new Set<string>();const rows=v.rows.map(row=>{require(exact(row,['accountId','code','name','debitCents','creditCents','sourceLines'])&&customerUuid(row.accountId)&&!ids.has(row.accountId)&&typeof row.code==='string'&&row.code.length<=80&&financeAccountReviewReason(row.name)&&[...row.name].length<=200&&cents(row.debitCents)&&cents(row.creditCents)&&count(row.sourceLines)&&row.sourceLines>0);ids.add(row.accountId);return Object.freeze({accountId:row.accountId,code:row.code,name:row.name,debitCents:row.debitCents,creditCents:row.creditCents,sourceLines:row.sourceLines});});
 require(rows.reduce((n,row)=>n+BigInt(row.debitCents),0n).toString()===v.totalDebitCents&&rows.reduce((n,row)=>n+BigInt(row.creditCents),0n).toString()===v.totalCreditCents&&v.zeroEffect===(v.totalDebitCents==='0')&&v.zeroEffect===(rows.length===0)&&v.zeroEffect===(v.componentCount===0)&&rows.reduce((n,row)=>n+row.sourceLines,0)<=v.componentCount&&new Set(v.negativeAccountIds).size===v.negativeAccountIds.length&&v.negativeAccountIds.every(id=>customerUuid(id)&&ids.has(id)));
 return Object.freeze({...v,versions,rows:Object.freeze(rows),negativeAccountIds:Object.freeze([...v.negativeAccountIds])}) as OpeningJournalPreview;
}
