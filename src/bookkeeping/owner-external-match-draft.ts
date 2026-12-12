import {parseOwnerExternalMatchSave,reviewOwnerExternalMatchPlan} from './owner-external-match-contract.ts';
import type {parseOwnerExternalMatchWorkspace} from './owner-external-match-workspace-contract.ts';
export type OwnerExternalMatchWorkspace=Extract<ReturnType<typeof parseOwnerExternalMatchWorkspace>,{state:'workspace'}>;
export type OwnerExternalMatchLine=Readonly<{allocationId:string;componentKey:string;cents:string}>;
export function ownerExternalMatchEntryIssue(workspace:OwnerExternalMatchWorkspace,key:string,selectedKeys:readonly string[]):string|null{
 const component=workspace.inventory.components.find(row=>row.kind+':'+row.id===key),state=workspace.componentStates.find(row=>row.kind+':'+row.id===key);
 if(!component||!state||state.basisBlocked||!component.available.length)return state?.correctedCents!==undefined&&state.correctedCents!=='0'?'Corrected amount unavailable':'Amount unavailable';
 if(component.kind!=='receipt_fee')return state.receiptIdentityCompatible?null:'Different source reference';
 if(state.feeIdentityCompatible)return null;
 if(!state.receiptIdentityCompatible)return 'Different source reference';
 return state.receiptId!==null&&selectedKeys.includes('receipt_gross:'+state.receiptId)?null:'Choose the related gross receipt first';
}
export function prepareOwnerExternalMatchDraft(workspace:OwnerExternalMatchWorkspace,reference:ReturnType<typeof parseOwnerExternalMatchSave>['reference'],lines:readonly OwnerExternalMatchLine[],reason:string){
 function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_DRAFT_REQUIRED');}
 require(workspace.matchingState==='unmatched'&&workspace.activeMatch===null&&!workspace.aliasSourceLinked&&lines.length<=1000);
 const components=new Map(workspace.inventory.components.map(row=>[row.kind+':'+row.id,row])),states=new Map(workspace.componentStates.map(row=>[row.kind+':'+row.id,row])),allocations=new Map(workspace.snapshot.receipt.content.allocations.map(row=>[row.id,row]));
 const used=new Map<string,bigint>(),offsets=new Map<string,bigint>(),slices:ReturnType<typeof parseOwnerExternalMatchSave>['slices'][number][]=[];
 for(const line of lines){
  const allocation=allocations.get(line.allocationId),component=components.get(line.componentKey),state=states.get(line.componentKey);require(allocation?.scope==='business'&&component&&state&&!state.basisBlocked&&/^[1-9][0-9]{0,18}$/.test(line.cents));
  require(ownerExternalMatchEntryIssue(workspace,line.componentKey,lines.map(row=>row.componentKey))===null);
  let remaining=BigInt(line.cents),offset=offsets.get(line.allocationId)??0n;
  for(const range of component.available){
   const key=line.componentKey+':'+range.offsetCents,spent=used.get(key)??0n,available=BigInt(range.cents)-spent;if(available===0n)continue;
   const part=remaining<available?remaining:available;require(part>0n&&slices.length<1000);
   slices.push({allocationId:line.allocationId,allocationOffsetCents:offset.toString(),componentKind:component.kind,componentId:component.id,componentOffsetCents:(BigInt(range.offsetCents)+spent).toString(),cents:part.toString()});
   used.set(key,spent+part);offset+=part;remaining-=part;if(remaining===0n)break;
  }
  require(remaining===0n);offsets.set(line.allocationId,offset);
 }
 const alternateRequired=slices.some(slice=>{const state=states.get(slice.componentKind+':'+slice.componentId)!;return slice.componentKind==='receipt_fee'&&!slices.some(row=>row.componentKind==='receipt_gross'&&row.componentId===state.receiptId)?state.directFeeIdentityCompatible===false:state.directReceiptIdentityCompatible===false;});
 require(!alternateRequired||workspace.aliasReview);
 const save=parseOwnerExternalMatchSave({reference,envelopeId:workspace.envelopeId,revisionId:workspace.inventory.revisionId,expectedFinanceSequence:workspace.inventory.financeSequence,slices,reason,...(alternateRequired?{aliasReview:workspace.aliasReview}:{})});
 const review=reviewOwnerExternalMatchPlan(workspace.snapshot,workspace.inventory,save,workspace.businessId);return Object.freeze({save,review});
}
