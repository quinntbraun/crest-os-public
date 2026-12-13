// Internal consistency of one immutable source audit, not historical authorization.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
export function verifyRetainedFinancialSourceAudit(audits:readonly Row[],op:Row,entity:string,id:string,action:string,reason:string,receipt:unknown){
 function require(value:unknown):asserts value{if(!value)throw Error('RETAINED_FINANCIAL_SOURCE_AUDIT_REQUIRED');}
 const matches=audits.filter(a=>a.operation_id===op.operation_id);require(matches.length===1);const a=matches[0]!,delta={schemaVersion:1,before:null,after:receipt};
 require(a.entity_kind===entity&&a.entity_id===id&&a.entity_version==='1'&&a.action===action&&a.reason===reason&&a.actor_id===op.actor_id&&a.created_by===op.actor_id&&a.origin==='manual'&&a.import_row_id===null&&customerInstant(a.recorded_at)&&a.created_at===a.recorded_at&&customerInstant(op.created_at)&&customerInstant(op.committed_at)&&op.created_at<=a.recorded_at&&a.recorded_at<=op.committed_at&&typeof a.delta==='string'&&isDeepStrictEqual(parseRecoveryJson(a.delta),delta));
 const payload={schemaVersion:1,hashFormat:'pg17-jsonb-text-utf8-v1',id:a.id,businessId:a.business_id,operationId:a.operation_id,actorId:a.actor_id,createdBy:a.created_by,entityKind:a.entity_kind,entityId:a.entity_id,entityVersion:a.entity_version,action:a.action,reason:a.reason,delta,origin:a.origin,importRowId:a.import_row_id,databasePrincipal:a.database_principal,recordedAt:a.recorded_at,effectiveAt:a.effective_at};
 require(typeof a.hash_input==='string'&&a.payload===a.hash_input&&a.hash_input===feeSourceJsonb(payload)&&createHash('sha256').update(a.hash_input,'utf8').digest('hex')===a.event_hash&&isDeepStrictEqual(parseRecoveryJson(a.payload),payload));return a;
}
