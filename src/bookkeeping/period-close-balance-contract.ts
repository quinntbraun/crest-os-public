import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountCode,financeAccountReviewReason,parseFinanceAccountIdentity} from './finance-account-contract.ts';
export const balanceControlRequirements=['debt_and_other_liabilities','tax_classification','assets_and_prepaids','cash_and_checks','transit','owner_custody'] as const;
type Requirement=typeof balanceControlRequirements[number];
type Binding=Readonly<{businessId:string;periodId:string;generation:string;startsOn:string;throughOn:string;timeZone:string;state:'open'|'locked'}>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_BALANCE_REVIEW_REQUIRED');}
const amount=(value:unknown):value is string=>typeof value==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(value);
function requirement(kind:string|null,type:string):Requirement{
 if(kind==='tax_payable'){require(type==='liability');return 'tax_classification';}
 if(kind==='cash'||kind==='checks'){require(type==='asset');return 'cash_and_checks';}
 if(kind==='transfer_transit'){require(type==='asset');return 'transit';}
 if(kind==='owner_custody'){require(type==='asset');return 'owner_custody';}
 if(kind==='debt'||kind==='due_owner'||kind===null&&type==='liability'){require(type==='liability');return 'debt_and_other_liabilities';}
 require(type==='asset'&&(kind===null||['fixed_asset','accumulated_depreciation','prepaid','other_receivable'].includes(kind)));return 'assets_and_prepaids';
}
export function parsePeriodCloseBalanceControls(input:unknown,binding:Binding){
 require(customerUuid(binding.businessId)&&customerUuid(binding.periodId)&&customerVersion(binding.generation,true)&&customerDate(binding.startsOn)&&customerDate(binding.throughOn)&&binding.startsOn<=binding.throughOn&&(binding.state==='open'||binding.state==='locked')&&(BigInt(binding.generation)%2n===1n)===(binding.state==='locked'));
 require(exact(input,['profile','businessId','periodId','periodGeneration','periodState','startsOn','throughOn','timeZone','asOfOn','observedBusinessOn','periodElapsed','rows','arithmeticInventoryComplete','taxArithmeticVerified','physicalEvidenceVerified','classificationReviewVerified','completeExceptionInventory','lockAuthorized','lockPerformed','sourceSha256'])&&(input.profile==='crest.period-close-balance-control-inventory.v1'||input.profile==='crest.period-close-balance-control-inventory.v2'||input.profile==='crest.period-close-balance-control-inventory.v3'||input.profile==='crest.period-close-balance-control-inventory.v4')&&input.businessId===binding.businessId&&input.periodId===binding.periodId&&input.periodGeneration===binding.generation&&input.periodState===binding.state&&input.startsOn===binding.startsOn&&input.throughOn===binding.throughOn&&input.timeZone===binding.timeZone&&customerDate(input.asOfOn)&&customerDate(input.observedBusinessOn)&&input.asOfOn===(input.observedBusinessOn<binding.throughOn?input.observedBusinessOn:binding.throughOn)&&input.asOfOn>=binding.startsOn&&input.periodElapsed===(binding.throughOn<input.observedBusinessOn)&&input.arithmeticInventoryComplete===true&&input.taxArithmeticVerified===true&&input.physicalEvidenceVerified===false&&input.classificationReviewVerified===false&&input.completeExceptionInventory===false&&input.lockAuthorized===false&&input.lockPerformed===false&&typeof input.sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(input.sourceSha256)&&Array.isArray(input.rows)&&input.rows.length<=512);
 const classifications=input.profile==='crest.period-close-balance-control-inventory.v4';
 const ownerSources=classifications||input.profile==='crest.period-close-balance-control-inventory.v3',transfers=ownerSources||input.profile==='crest.period-close-balance-control-inventory.v2';
 const ids=new Set<string>();
 const rows=input.rows.map(row=>{
  require(exact(row,['accountId','code','name','controlKind','normalSide','accountType','reportRole','requirement','bookCents','openingCents','openingComponentCount','moneyCents','moneyMovementCount','recordingErrorCents','recordingErrorCount','periodLineCount','uncoveredLineCount','sourceCents','sourceState','activePhysicalChannel','evidenceRequired',...(classifications?['classifiedCents','classificationCount']:[]),...(transfers?['transferCents','transferLegCount']:[]),...(ownerSources?['ownerCents','ownerSourceCount']:[])])&&customerUuid(row.accountId)&&!ids.has(row.accountId)&&financeAccountCode(row.code)&&financeAccountReviewReason(row.name)&&[...row.name].length<=200&&(row.controlKind===null||typeof row.controlKind==='string')&&(row.accountType==='asset'||row.accountType==='liability')&&(row.normalSide==='debit'||row.normalSide==='credit'));
  const transferCents=transfers?row.transferCents:'0',transferLegCount=transfers?row.transferLegCount:'0';require(amount(transferCents)&&customerVersion(transferLegCount,true)&&(transferLegCount!=='0'||transferCents==='0')&&(row.controlKind==='transfer_transit'||transferCents==='0'&&transferLegCount==='0'));
  const ownerCents=ownerSources?row.ownerCents:'0',ownerSourceCount=ownerSources?row.ownerSourceCount:'0';require(amount(ownerCents)&&customerVersion(ownerSourceCount,true)&&(ownerSourceCount!=='0'||ownerCents==='0')&&(['owner_custody','due_owner'].includes(row.controlKind as string)||ownerCents==='0'&&ownerSourceCount==='0'));
  const classifiedCents=classifications?row.classifiedCents:'0',classificationCount=classifications?row.classificationCount:'0';
  require(amount(classifiedCents)&&customerVersion(classificationCount,true)&&(classificationCount!=='0'||classifiedCents==='0')
    &&(classificationCount==='0'||['debt','other_receivable','transfer_transit','prepaid','fixed_asset','accumulated_depreciation'].includes(row.controlKind as string)));
  require(classifications||row.controlKind!=='other_receivable');
  parseFinanceAccountIdentity({code:row.code,accountType:row.accountType,normalSide:row.normalSide,controlKind:row.controlKind,reportRole:row.reportRole});
  const required=requirement(row.controlKind,row.accountType);require(row.requirement===required);
  require(amount(row.bookCents)&&amount(row.openingCents)&&amount(row.moneyCents)&&amount(row.recordingErrorCents)&&customerVersion(row.openingComponentCount,true)&&customerVersion(row.moneyMovementCount,true)&&customerVersion(row.recordingErrorCount,true)&&customerVersion(row.periodLineCount,true)&&typeof row.activePhysicalChannel==='boolean'&&typeof row.evidenceRequired==='boolean');
  require(row.evidenceRequired===(BigInt(row.bookCents)!==0n||BigInt(row.openingComponentCount)>0n||BigInt(row.periodLineCount)>0n||row.activePhysicalChannel));
  if(row.controlKind==='tax_payable')require(row.sourceCents===null&&row.uncoveredLineCount===null&&row.sourceState==='kernel_verified');
  else{
   require(amount(row.sourceCents)&&customerVersion(row.uncoveredLineCount,true)&&BigInt(row.sourceCents)===BigInt(row.openingCents)+BigInt(row.moneyCents)+BigInt(row.recordingErrorCents)+BigInt(transferCents)+BigInt(ownerCents)+BigInt(classifiedCents));
   require(row.sourceState===(BigInt(row.uncoveredLineCount)>0n?'unavailable':row.bookCents!==row.sourceCents?'mismatch':(row.controlKind==='cash'||row.controlKind==='owner_custody'||transfers&&row.controlKind==='transfer_transit')&&BigInt(row.bookCents)<0n?'economic_violation':'matched'));
  }
  ids.add(row.accountId);return Object.freeze({accountId:row.accountId,code:row.code,name:row.name,controlKind:row.controlKind,normalSide:row.normalSide,accountType:row.accountType,reportRole:row.reportRole as string,requirement:required,bookCents:row.bookCents,openingCents:row.openingCents,openingComponentCount:row.openingComponentCount,moneyCents:row.moneyCents,moneyMovementCount:row.moneyMovementCount,recordingErrorCents:row.recordingErrorCents,recordingErrorCount:row.recordingErrorCount,...(classifications?{classifiedCents,classificationCount}:{}),...(transfers?{transferCents,transferLegCount}:{}),...(ownerSources?{ownerCents,ownerSourceCount}:{}),periodLineCount:row.periodLineCount,uncoveredLineCount:row.uncoveredLineCount as string|null,sourceCents:row.sourceCents as string|null,sourceState:row.sourceState as 'matched'|'mismatch'|'unavailable'|'kernel_verified'|'economic_violation',activePhysicalChannel:row.activePhysicalChannel,evidenceRequired:row.evidenceRequired});
 });
 const groups=balanceControlRequirements.map(requirement=>{
  const accounts=rows.filter(row=>row.requirement===requirement),unavailable=accounts.filter(row=>row.sourceState==='unavailable'),mismatched=accounts.filter(row=>row.sourceState==='mismatch'||row.sourceState==='economic_violation'),evidence=accounts.filter(row=>row.evidenceRequired);
  return Object.freeze({requirement,accountIds:Object.freeze(accounts.map(row=>row.accountId)),unavailableIds:Object.freeze(unavailable.map(row=>row.accountId)),mismatchedIds:Object.freeze(mismatched.map(row=>row.accountId)),evidenceRequiredIds:Object.freeze(evidence.map(row=>row.accountId)),state:unavailable.length?'unavailable' as const:mismatched.length||evidence.length?'needs_review' as const:'verified' as const});
 });
 return Object.freeze({profile:input.profile,...binding,asOfOn:input.asOfOn,observedBusinessOn:input.observedBusinessOn,periodElapsed:input.periodElapsed as boolean,sourceSha256:input.sourceSha256,rows:Object.freeze(rows),groups:Object.freeze(groups),arithmeticInventoryComplete:true as const,taxArithmeticVerified:true as const,physicalEvidenceVerified:false as const,classificationReviewVerified:false as const,completeExceptionInventory:false as const,lockAuthorized:false as const,lockPerformed:false as const});
}
// The owner HTTP response carries this normalized view, while the database returns
// periodGeneration/periodState. Accept only that exact view and recompute its groups.
export function parsePeriodCloseBalanceControlsView(input:unknown,binding:Binding){
 require(exact(input,['profile','businessId','periodId','generation','startsOn','throughOn','timeZone','state','asOfOn','observedBusinessOn','periodElapsed','sourceSha256','rows','groups','arithmeticInventoryComplete','taxArithmeticVerified','physicalEvidenceVerified','classificationReviewVerified','completeExceptionInventory','lockAuthorized','lockPerformed']));
 const {generation,state,groups,...body}=input;
 const parsed=parsePeriodCloseBalanceControls({...body,periodGeneration:generation,periodState:state},binding);
 require(Array.isArray(groups)&&groups.length===parsed.groups.length);
 for(let i=0;i<groups.length;i++){const row=groups[i],expected=parsed.groups[i]!;require(exact(row,['requirement','accountIds','unavailableIds','mismatchedIds','evidenceRequiredIds','state'])&&row.requirement===expected.requirement&&row.state===expected.state);for(const key of ['accountIds','unavailableIds','mismatchedIds','evidenceRequiredIds'] as const){const list=row[key];require(Array.isArray(list)&&list.length===expected[key].length&&list.every((value,index)=>value===expected[key][index]));}}
 return parsed;
}
