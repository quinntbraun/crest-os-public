export const closeWorkId=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
export function periodCloseWorkFixture(){
 const id=closeWorkId,binding={businessId:id(1),periodId:id(2),generation:'0',startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'UTC',state:'open' as const};
 const draft=(n:number,items:string[])=>({draftRevisionId:id(20+n),draftId:id(30+n),revision:'1',jobId:id(3),customerId:id(4),createdAt:'2026-06-29T12:00:00.000000Z',dueOn:'2026-07-01',selectedOutcomeIds:items});
 const wire={profile:'crest.period-close-workflow-inventory.v1',businessId:binding.businessId,periodId:binding.periodId,periodGeneration:'0',periodState:'open',startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:'UTC',pendingDrafts:[draft(1,[id(5)]),draft(2,[id(5)])],unbilledWork:[{outcomeId:id(5),jobId:id(3),customerId:id(4),completedAt:'2026-06-28T12:00:00.000000Z',completedOn:'2026-06-28',completedCents:'12500',description:'Interior restoration and pet hair removal',laterInvoiceId:id(6),laterIssuedOn:'2026-07-02',pendingDraftIds:[id(31),id(32)]}],workflowInventoryComplete:true,completeExceptionInventory:false,postingAuthorized:false,lockPerformed:false,sourceSha256:'a'.repeat(64)};
 return{binding,wire};
}
