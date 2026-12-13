import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {moneyChannelCents} from './finance-money-channel-contract.ts';
import {parseOwnerExternalEvidenceSnapshot} from './owner-external-evidence-workspace-contract.ts';
import {ownerExternalMatchComponentKinds,parseOwnerExternalMatchInventory,parseOwnerExternalMatchReference,parseOwnerExternalMatchResult,parseOwnerExternalMatchAliasReview} from './owner-external-match-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_WORKSPACE_REQUIRED');}
function receipt(value:unknown,businessId:string){
 require(value!==null&&typeof value==='object'&&!Array.isArray(value));const row=value as Record<string,unknown>;
 const reference=parseOwnerExternalMatchReference({kind:row.actionKind,operationId:row.operationId,recoveryEpoch:row.recoveryEpoch,actionId:row.actionId}),result=parseOwnerExternalMatchResult({state:'committed',receipt:row},businessId,reference);require(result.state==='committed');return result.receipt;
}
export function parseOwnerExternalMatchWorkspaceRequest(value:unknown){
 require(exact(value,['envelopeId','fromOn','throughOn'])&&customerUuid(value.envelopeId)&&customerDate(value.fromOn)&&customerDate(value.throughOn)&&value.fromOn<=value.throughOn);
 return Object.freeze({envelopeId:value.envelopeId,fromOn:value.fromOn,throughOn:value.throughOn});
}
export function parseOwnerExternalMatchWorkspace(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerExternalMatchWorkspaceRequest>){
 require(customerUuid(businessId));const sent=parseOwnerExternalMatchWorkspaceRequest(request);
 if(exact(value,['schemaVersion','state','businessId','envelopeId'])&&value.schemaVersion===1&&value.state==='absent'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId)return Object.freeze({state:'absent' as const,businessId,envelopeId:sent.envelopeId});
 const aliasAware=value!==null&&typeof value==='object'&&'schemaVersion' in value&&value.schemaVersion===3,correctionAware=aliasAware||value!==null&&typeof value==='object'&&'schemaVersion' in value&&value.schemaVersion===2;
 require(exact(value,['schemaVersion','state','businessId','envelopeId','fromOn','throughOn','matchingSequence','snapshot','inventory','componentStates','unattributedFees','activeMatch','matchingState','coverageVerified','closeAuthorized',...(correctionAware?['correctionAffectedMatch']:[]),...(aliasAware?['aliasReview','aliasAffectedMatch','aliasSourceLinked']:[])])&&(value.schemaVersion===1||value.schemaVersion===2||value.schemaVersion===3)&&value.state==='workspace'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId&&value.fromOn===sent.fromOn&&value.throughOn===sent.throughOn&&customerVersion(value.matchingSequence,true)&&value.coverageVerified===false&&value.closeAuthorized===false);
 const aliasReview=aliasAware&&value.aliasReview!==null?parseOwnerExternalMatchAliasReview(value.aliasReview):null;
 require(!aliasAware||typeof value.aliasAffectedMatch==='boolean'&&typeof value.aliasSourceLinked==='boolean'&&(!value.aliasSourceLinked||aliasReview===null));
 const snapshot=parseOwnerExternalEvidenceSnapshot(value.snapshot,businessId),inventory=parseOwnerExternalMatchInventory(value.inventory,businessId);
 require(snapshot.reference.envelopeId===sent.envelopeId&&inventory.envelopeId===sent.envelopeId&&inventory.revisionId===snapshot.reference.revisionId&&inventory.channelId===snapshot.receipt.channelId&&inventory.components.every(row=>row.effectiveOn>=sent.fromOn&&row.effectiveOn<=sent.throughOn));
 require(Array.isArray(value.componentStates)&&value.componentStates.length===inventory.components.length);const keys=new Set<string>();
 const componentStates=value.componentStates.map(state=>{
  require(exact(state,['kind','id','receiptId','basisBlocked','receiptIdentityCompatible','feeIdentityCompatible',...(correctionAware?['correctedCents','correctedRanges']:[]),...(aliasAware?['directReceiptIdentityCompatible','directFeeIdentityCompatible']:[])])&&ownerExternalMatchComponentKinds.some(kind=>kind===state.kind)&&customerUuid(state.id)&&(state.receiptId===null||customerUuid(state.receiptId))&&typeof state.basisBlocked==='boolean'&&typeof state.receiptIdentityCompatible==='boolean'&&typeof state.feeIdentityCompatible==='boolean');
  require(!aliasAware||typeof state.directReceiptIdentityCompatible==='boolean'&&typeof state.directFeeIdentityCompatible==='boolean'&&(aliasReview!==null||value.aliasSourceLinked===true||state.receiptIdentityCompatible===state.directReceiptIdentityCompatible&&state.feeIdentityCompatible===state.directFeeIdentityCompatible));
  const kind=state.kind as typeof ownerExternalMatchComponentKinds[number],key=kind+':'+state.id,component=inventory.components.find(row=>row.kind===kind&&row.id===state.id);require(component&&!keys.has(key)&&(!state.basisBlocked||component.available.length===0));keys.add(key);
  require(kind==='receipt_fee'||state.feeIdentityCompatible===false);require(kind!=='personal_funding'||state.receiptId===null);require(kind!=='receipt_gross'||state.receiptId===state.id);require(kind!=='receipt_fee'||customerUuid(state.receiptId));
  let correctedCents='0';const correctedRanges:Readonly<{offsetCents:string;cents:string}>[]=[];
  if(correctionAware){
   require(moneyChannelCents(state.correctedCents)&&BigInt(state.correctedCents as string)>=0n&&Array.isArray(state.correctedRanges)&&state.correctedRanges.length<=1000);let end=0n,total=0n;const magnitude=BigInt(component.signedCents)<0n?-BigInt(component.signedCents):BigInt(component.signedCents);
   for(const part of state.correctedRanges){require(exact(part,['offsetCents','cents'])&&customerVersion(part.offsetCents,true)&&moneyChannelCents(part.cents)&&BigInt(part.cents as string)>0n);const start=BigInt(part.offsetCents),stop=start+BigInt(part.cents as string);require(start>=end&&stop<=magnitude&&component.available.every(range=>stop<=BigInt(range.offsetCents)||start>=BigInt(range.offsetCents)+BigInt(range.cents)));end=stop;total+=BigInt(part.cents as string);correctedRanges.push(Object.freeze({offsetCents:part.offsetCents,cents:part.cents as string}));}
   require(total===BigInt(state.correctedCents as string)&&(kind==='custody_movement'||total===0n));correctedCents=state.correctedCents as string;
  }
  return Object.freeze({kind,id:state.id,receiptId:state.receiptId as string|null,basisBlocked:state.basisBlocked,receiptIdentityCompatible:state.receiptIdentityCompatible,feeIdentityCompatible:state.feeIdentityCompatible,...(correctionAware?{correctedCents,correctedRanges:Object.freeze(correctedRanges)}:{}),...(aliasAware?{directReceiptIdentityCompatible:state.directReceiptIdentityCompatible as boolean,directFeeIdentityCompatible:state.directFeeIdentityCompatible as boolean}:{})});
 });
 require(Array.isArray(value.unattributedFees)&&value.unattributedFees.length<=1000);const payments=new Set<string>();
 const unattributedFees=value.unattributedFees.map(row=>{
  require(exact(row,['paymentId','feeCents','attributedCents','unattributedCents'])&&customerUuid(row.paymentId)&&!payments.has(row.paymentId)&&[row.feeCents,row.attributedCents,row.unattributedCents].every(moneyChannelCents)&&BigInt(row.feeCents as string)>0n&&BigInt(row.attributedCents as string)>=0n&&BigInt(row.unattributedCents as string)>0n&&BigInt(row.attributedCents as string)+BigInt(row.unattributedCents as string)===BigInt(row.feeCents as string));payments.add(row.paymentId);
  return Object.freeze({paymentId:row.paymentId,feeCents:row.feeCents as string,attributedCents:row.attributedCents as string,unattributedCents:row.unattributedCents as string});
 });
 const activeMatch=value.activeMatch===null?null:receipt(value.activeMatch,businessId);
 require(activeMatch===null||activeMatch.actionKind==='match'&&activeMatch.envelopeId===sent.envelopeId&&BigInt(activeMatch.sequence)<=BigInt(value.matchingSequence)&&BigInt(activeMatch.body.expectedFinanceSequence)<=BigInt(inventory.financeSequence));
 require(!correctionAware||typeof value.correctionAffectedMatch==='boolean'&&(activeMatch!==null||value.correctionAffectedMatch===false));
 require(!aliasAware||!value.aliasAffectedMatch||activeMatch?.actionKind==='match'&&activeMatch.body.aliasReview!==undefined);
 const matchingState=activeMatch===null?'unmatched' as const:correctionAware&&value.correctionAffectedMatch?'source_changed' as const:aliasAware&&value.aliasAffectedMatch?'alias_changed' as const:activeMatch.revisionId===snapshot.reference.revisionId?'active' as const:'stale' as const;require(value.matchingState===matchingState);
 return Object.freeze({schemaVersion:aliasAware?3 as const:correctionAware?2 as const:1 as const,state:'workspace' as const,...(correctionAware?{correctionAffectedMatch:value.correctionAffectedMatch as boolean}:{}),...(aliasAware?{aliasReview,aliasAffectedMatch:value.aliasAffectedMatch as boolean,aliasSourceLinked:value.aliasSourceLinked as boolean}:{}),businessId,...sent,matchingSequence:value.matchingSequence,snapshot,inventory,componentStates:Object.freeze(componentStates),unattributedFees:Object.freeze(unattributedFees),activeMatch,matchingState,coverageVerified:false as const,closeAuthorized:false as const});
}
export function parseOwnerExternalMatchHistoryRequest(value:unknown){
 require(exact(value,['envelopeId','beforeSequence'])&&customerUuid(value.envelopeId)&&(value.beforeSequence===null||customerVersion(value.beforeSequence)&&value.beforeSequence!=='0'));
 return Object.freeze({envelopeId:value.envelopeId,beforeSequence:value.beforeSequence as string|null});
}
export function parseOwnerExternalMatchHistory(value:unknown,businessId:string,request:ReturnType<typeof parseOwnerExternalMatchHistoryRequest>){
 require(customerUuid(businessId));const sent=parseOwnerExternalMatchHistoryRequest(request);
 if(exact(value,['schemaVersion','state','businessId','envelopeId'])&&value.schemaVersion===1&&value.state==='absent'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId)return Object.freeze({state:'absent' as const,businessId,envelopeId:sent.envelopeId});
 require(exact(value,['schemaVersion','state','businessId','envelopeId','beforeSequence','latestSequence','rows','hasMore','nextBeforeSequence'])&&value.schemaVersion===1&&value.state==='history'&&value.businessId===businessId&&value.envelopeId===sent.envelopeId&&value.beforeSequence===sent.beforeSequence&&customerVersion(value.latestSequence,true)&&Array.isArray(value.rows)&&value.rows.length<=10&&typeof value.hasMore==='boolean');
 const latestSequence=value.latestSequence;require(sent.beforeSequence===null||BigInt(sent.beforeSequence)<=BigInt(latestSequence));let previous=sent.beforeSequence===null?BigInt(latestSequence)+1n:BigInt(sent.beforeSequence);const ids=new Set<string>();
 const rows=value.rows.map(row=>{
  require(exact(row,['receipt','releaseReceipt']));const saved=receipt(row.receipt,businessId);require(saved.envelopeId===sent.envelopeId&&BigInt(saved.sequence)<previous&&!ids.has(saved.actionId));previous=BigInt(saved.sequence);ids.add(saved.actionId);
  const released=row.releaseReceipt===null?null:receipt(row.releaseReceipt,businessId);
  require(released===null||saved.actionKind==='match'&&released.actionKind==='release'&&released.targetMatchId===saved.actionId&&released.envelopeId===saved.envelopeId&&released.revisionId===saved.revisionId&&BigInt(released.sequence)>BigInt(saved.sequence)&&BigInt(released.sequence)<=BigInt(latestSequence));
  return Object.freeze({receipt:saved,releaseReceipt:released});
 });
 require(value.hasMore?rows.length===10&&value.nextBeforeSequence===rows.at(-1)!.receipt.sequence:value.nextBeforeSequence===null);
 require(value.latestSequence!=='0'||rows.length===0&&!value.hasMore);
 require(sent.beforeSequence!==null||latestSequence==='0'||rows[0]?.receipt.sequence===latestSequence);
 return Object.freeze({schemaVersion:1 as const,state:'history' as const,businessId,...sent,latestSequence:value.latestSequence,rows:Object.freeze(rows),hasMore:value.hasMore,nextBeforeSequence:value.nextBeforeSequence as string|null});
}
