import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountCode,financeAccountReviewReason} from './finance-account-contract.ts';
import {parseReconciliationCurrent} from './statement-reconciliation-contract.ts';
type Binding=Readonly<{businessId:string;periodId:string;generation:string;startsOn:string;throughOn:string;timeZone:string;state:'open'|'locked'}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_RECONCILIATION_REVIEW_REQUIRED');}
const nextDay=(date:string)=>new Date(Date.parse(date+'T00:00:00.000Z')+86400000).toISOString().slice(0,10);
export function assessPeriodStatementCoverage(fromOn:string,throughOn:string,intervals:readonly Readonly<{statementId:string;startsOn:string;endsOn:string}>[]){
 require(customerDate(fromOn)&&customerDate(throughOn)&&fromOn<=throughOn);
 const rows=[...intervals].sort((a,b)=>a.startsOn.localeCompare(b.startsOn)||a.endsOn.localeCompare(b.endsOn));
 const ids=new Set<string>();for(const row of rows){require(customerUuid(row.statementId)&&!ids.has(row.statementId)&&customerDate(row.startsOn)&&customerDate(row.endsOn)&&row.startsOn<=row.endsOn);ids.add(row.statementId);}
 // Two distinct current approvals must never be merged to hide overlap.
 for(let i=1;i<rows.length;i++)if(rows[i]!.startsOn<=rows[i-1]!.endsOn)return Object.freeze({state:'conflicting_approvals' as const,coveredThrough:null,closingStatementId:null});
 let cursor=fromOn,coveredThrough:string|null=null,closingStatementId:string|null=null;
 for(const row of rows){
  if(row.endsOn<cursor)continue;if(row.startsOn>cursor)break;
  coveredThrough=row.endsOn;
  if(row.endsOn>=throughOn){if(row.endsOn===throughOn)closingStatementId=row.statementId;return Object.freeze({state:'covered' as const,coveredThrough,closingStatementId});}
  cursor=nextDay(row.endsOn);
 }
 return Object.freeze({state:'coverage_gap' as const,coveredThrough,closingStatementId});
}
export function parsePeriodCloseReconciliationInventory(input:unknown,binding:Binding){
 require(customerUuid(binding.businessId)&&customerUuid(binding.periodId)&&customerVersion(binding.generation,true)&&customerDate(binding.startsOn)&&customerDate(binding.throughOn)&&binding.startsOn<=binding.throughOn&&(binding.state==='open'||binding.state==='locked')&&(BigInt(binding.generation)%2n===1n)===(binding.state==='locked'));
 require(exact(input,['profile','businessId','periodId','periodGeneration','periodState','startsOn','throughOn','timeZone','accounts','statements','inventoryComplete','completeExceptionInventory','lockAuthorized','lockPerformed','sourceSha256'])&&input.profile==='crest.period-close-reconciliation-inventory.v1'&&input.businessId===binding.businessId&&input.periodId===binding.periodId&&input.periodGeneration===binding.generation&&input.periodState===binding.state&&input.startsOn===binding.startsOn&&input.throughOn===binding.throughOn&&input.timeZone===binding.timeZone&&input.inventoryComplete===true&&input.completeExceptionInventory===false&&input.lockAuthorized===false&&input.lockPerformed===false&&typeof input.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(input.sourceSha256));
 require(Array.isArray(input.accounts)&&input.accounts.length<=512&&Array.isArray(input.statements)&&input.statements.length<=1000);
 const accountIds=new Set<string>(),statementIds=new Set<string>();
 const accounts=input.accounts.map(row=>{
  require(exact(row,['accountId','code','name','requiredFrom','requiredThrough','scopeState'])&&customerUuid(row.accountId)&&!accountIds.has(row.accountId)&&financeAccountCode(row.code)&&financeAccountReviewReason(row.name)&&[...row.name].length<=200&&customerDate(row.requiredFrom)&&row.requiredFrom>=binding.startsOn&&row.requiredFrom<=binding.throughOn&&row.requiredThrough===binding.throughOn&&(row.scopeState==='required'||row.scopeState==='review_required'));
  accountIds.add(row.accountId);return Object.freeze({accountId:row.accountId,code:row.code,name:row.name,requiredFrom:row.requiredFrom,requiredThrough:row.requiredThrough,scopeState:row.scopeState});
 });
 const statements=input.statements.map(row=>{
  require(exact(row,['statementId','accountId','startsOn','endsOn','latestReconciliationId','latestGeneration','verification'])&&customerUuid(row.statementId)&&!statementIds.has(row.statementId)&&customerUuid(row.accountId)&&accountIds.has(row.accountId)&&customerDate(row.startsOn)&&customerDate(row.endsOn)&&row.startsOn<=row.endsOn&&row.startsOn<=binding.throughOn);
  const account=accounts.find(a=>a.accountId===row.accountId)!;require(row.endsOn>=account.requiredFrom);statementIds.add(row.statementId);
  require(row.latestReconciliationId===null&&row.latestGeneration===null||customerUuid(row.latestReconciliationId)&&customerVersion(row.latestGeneration));
  let verification:ReturnType<typeof parseReconciliationCurrent>|Readonly<{state:'unsupported';reason:'opening_coverage'}>;
  if(exact(row.verification,['state','reason'])&&row.verification.state==='unsupported'&&row.verification.reason==='opening_coverage'){require(row.latestReconciliationId!==null);verification=Object.freeze({state:'unsupported' as const,reason:'opening_coverage' as const});}
  else{verification=parseReconciliationCurrent(row.verification,binding.businessId,row.statementId);if(verification.state==='absent')require(row.latestReconciliationId===null);else require(verification.receipt!==undefined&&verification.receipt.accountId===row.accountId&&verification.receipt.reconciliationId===row.latestReconciliationId&&verification.receipt.generation===row.latestGeneration);}
  if('receipt' in verification&&verification.receipt)Object.freeze(verification.receipt);Object.freeze(verification);
  return Object.freeze({statementId:row.statementId,accountId:row.accountId,startsOn:row.startsOn,endsOn:row.endsOn,latestReconciliationId:row.latestReconciliationId,latestGeneration:row.latestGeneration,verification});
 });
 const assessed=accounts.map(account=>{
  const coverage=assessPeriodStatementCoverage(account.requiredFrom,account.requiredThrough,statements.filter(row=>row.accountId===account.accountId&&row.verification.state==='current'));
  return Object.freeze({...account,...coverage,state:coverage.state==='coverage_gap'&&account.scopeState==='review_required'?'scope_review_required' as const:coverage.state});
 });
 return Object.freeze({profile:'crest.period-close-reconciliation-inventory.v1' as const,...binding,sourceSha256:input.sourceSha256,accounts:Object.freeze(assessed),statements:Object.freeze(statements),coverageComplete:assessed.every(row=>row.state==='covered'),periodEndEvidenceComplete:assessed.every(row=>row.state==='covered'&&row.closingStatementId!==null),completeExceptionInventory:false as const,lockAuthorized:false as const,lockPerformed:false as const});
}
