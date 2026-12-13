import type {parsePeriodCloseCostDuplicatesWire} from '../period-close-cost-duplicates-contract.ts';
import type {parsePeriodCloseDocumentDuplicatesWire} from '../period-close-document-duplicates-contract.ts';
type Sources=Readonly<{costDuplicates?:Pick<ReturnType<typeof parsePeriodCloseCostDuplicatesWire>,'groups'|'sourceSha256'>|null;documentDuplicates?:Pick<ReturnType<typeof parsePeriodCloseDocumentDuplicatesWire>,'groups'|'sourceSha256'>|null}>;
export type SupplierCancellationSelection=Readonly<{family:'reference'|'file'|'expense';groupId:string}>;
export function supplierCancellationSelection(sources:Sources,selection:SupplierCancellationSelection|null){
 if(!selection||!['reference','file','expense'].includes(selection.family))return null;
 const source=selection.family!=='reference'?sources.documentDuplicates:sources.costDuplicates;
 if(!source)return null;
 const group=source.groups.find(group=>group.id===selection.groupId);
 if(!group||selection.family==='reference'&&group.kind!=='supplier_document')return null;
 const members=group.members.filter(member=>selection.family==='expense'||!('kind'in member)||member.kind==='supplier_bill').map(member=>Object.freeze({kind:'kind'in member?member.kind:'supplier_bill' as const,sourceId:member.sourceId,revision:member.revision,operationId:member.operationId,on:member.on,amountCents:member.amountCents,description:member.description,posted:member.posted}));
 if(selection.family==='expense'){if(group.kind!=='mixed_file'||!members.some(member=>member.kind==='expense')||!members.some(member=>member.kind==='supplier_bill'&&!member.posted))return null;}else if(members.length<2||!members.some(member=>!member.posted))return null;
 return Object.freeze({family:selection.family,groupId:group.id,projectionSha:source.sourceSha256,members:Object.freeze(members)});
}
