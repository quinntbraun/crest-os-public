import type {OwnerExternalMatchWorkspace} from '../../../bookkeeping/owner-external-match-draft';

type Component=OwnerExternalMatchWorkspace['inventory']['components'][number];
export function matchingEntryTitle(component:Component){
 if(component.kind==='personal_funding')return component.fundingElection==='reimbursement_due'?'Expense paid personally · reimbursement due':'Expense paid personally · contribution';
 if(component.kind==='receipt_gross')return 'Customer receipt · before fees';
 if(component.kind==='receipt_fee')return 'Fee withheld from receipt';
 return BigInt(component.signedCents)>0n?'Business funds received':'Business funds paid out';
}

// The short reference helps distinguish otherwise identical entries. Always keep
// the complete immutable record ID available alongside it for exact inspection.
export function matchingEntryReference(id:string){return id.slice(-8).toUpperCase();}
