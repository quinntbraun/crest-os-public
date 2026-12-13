import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {documentDuplicateId} from './period-close-document-duplicates-contract.ts';
function require(v:unknown):asserts v{if(!v)throw Error('CLOSE_DOCUMENT_DUPLICATE_REVIEW_REQUIRED');}
export function parseDocumentDuplicateReviewGroup(v:unknown){
 require(exact(v,['id','sha256','kind','members'])&&customerUuid(v.id)&&typeof v.sha256==='string'&&/^[a-f0-9]{64}$/.test(v.sha256)&&v.id===documentDuplicateId(v.sha256)&&(v.kind==='supplier_file'||v.kind==='mixed_file')&&Array.isArray(v.members)&&v.members.length>=2&&v.members.length<=2000);
 let prior='';const seen=new Set<string>();let expense=false,supplier=false;
 const members=v.members.map(m=>{require(exact(m,['kind','sourceId','revision','operationId','on','amountCents','description','posted','files'])&&(m.kind==='expense'||m.kind==='supplier_bill')&&customerUuid(m.sourceId)&&customerVersion(m.revision)&&customerUuid(m.operationId)&&customerDate(m.on)&&customerVersion(m.amountCents)&&financeAccountReviewReason(m.description)&&typeof m.posted==='boolean'&&Array.isArray(m.files)&&m.files.length>=1&&m.files.length<=2000);const key=m.kind+':'+m.sourceId;require(key>prior);prior=key;if(m.kind==='expense')expense=true;else supplier=true;let previous='';const files=m.files.map(file=>{require(exact(file,['kind','id'])&&file.kind===(m.kind==='expense'?'expense_receipt':'supplier_original')&&customerUuid(file.id));const key=file.kind+':'+file.id;require(key>previous&&!seen.has(key));previous=key;seen.add(key);return Object.freeze({kind:file.kind as 'expense_receipt'|'supplier_original',id:file.id});});return Object.freeze({kind:m.kind,sourceId:m.sourceId,revision:m.revision,operationId:m.operationId,on:m.on,amountCents:m.amountCents,description:m.description,posted:m.posted,files:Object.freeze(files)});});
 require(supplier&&(v.kind==='mixed_file'?expense:!expense)&&seen.size<=4000);
 return Object.freeze({id:v.id,sha256:v.sha256,kind:v.kind,members:Object.freeze(members)});
}
