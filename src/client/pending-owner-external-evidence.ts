import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract';
import {parseOwnerExternalEvidenceReference} from '../bookkeeping/owner-external-evidence-contract';
export const pendingOwnerExternalEvidenceKey='crest.owner-external-evidence.pending-reference.v1';
export function pendingOwnerExternalEvidence(value:unknown){
 if(!exact(value,['schemaVersion','businessId','binding','reference'])||value.schemaVersion!==1||!customerUuid(value.businessId)||typeof value.binding!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(value.binding))throw Error('OWNER_EXTERNAL_EVIDENCE_PENDING_REVIEW_REQUIRED');
 return Object.freeze({schemaVersion:1 as const,businessId:value.businessId,binding:value.binding,reference:parseOwnerExternalEvidenceReference(value.reference)});
}
export type PendingOwnerExternalEvidence=ReturnType<typeof pendingOwnerExternalEvidence>;
// Only four opaque references and the business/session binding survive a reload.
export function createPendingOwnerExternalEvidenceStore(storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>){
 function read(){try{const raw=storage.getItem(pendingOwnerExternalEvidenceKey);if(raw===null)return null;if(raw.length>2048||(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length!==8)throw Error();return pendingOwnerExternalEvidence(JSON.parse(raw));}catch{throw Error('OWNER_EXTERNAL_EVIDENCE_PENDING_REVIEW_REQUIRED');}}
 function require(entry:PendingOwnerExternalEvidence){if(JSON.stringify(read())!==JSON.stringify(pendingOwnerExternalEvidence(entry)))throw Error('OWNER_EXTERNAL_EVIDENCE_PENDING_REVIEW_REQUIRED');}
 return {read,require,write(entry:PendingOwnerExternalEvidence){const sealed=pendingOwnerExternalEvidence(entry);if(read()!==null)throw Error('OWNER_EXTERNAL_EVIDENCE_PENDING_REVIEW_REQUIRED');storage.setItem(pendingOwnerExternalEvidenceKey,JSON.stringify(sealed));require(sealed);},clear(entry:PendingOwnerExternalEvidence){require(entry);storage.removeItem(pendingOwnerExternalEvidenceKey);if(read()!==null)throw Error('OWNER_EXTERNAL_EVIDENCE_PENDING_REVIEW_REQUIRED');}};
}
