import {createHash} from 'node:crypto';
import {isLiveRecoveryBackupSnapshot,type RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {postgresJsonb} from '../bookkeeping/postgres-jsonb.ts';
import {replayUnclassifiedOutflowResolutionCapacity} from '../bookkeeping/unclassified-outflow-resolution-capacity.ts';

function require(value:unknown):asserts value{if(!value)throw Error('RECOVERY_UNCLASSIFIED_HISTORY_REVIEW_REQUIRED');}
const digest=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
const causes=new Set(['owner_distribution','ordinary_expense','fixed_asset','prepaid','bank_error_return','payable_settlement','transfer_dispatch']);
type Row=Readonly<{entry:unknown;revision:string;previous_revision:string|null;unresolved_after:string;previous_history_sha256:string;history_sha256:string}>;
export function verifyUnclassifiedResolutionChain(root:unknown,asOfOn:string,rows:readonly Row[]){
 require(exact(root,['profile','businessId','itemId','originalCents','actualOn','originalEventId','originalOperationId','originalGroupSequence','originalCaptureSha256','clearingMappingId'])&&root.profile==='crest.unclassified-resolution-root.v1'&&customerUuid(root.originalEventId)&&customerUuid(root.originalOperationId)&&customerUuid(root.clearingMappingId)&&typeof root.originalCaptureSha256==='string'&&/^[a-f0-9]{64}$/.test(root.originalCaptureSha256)&&Array.isArray(rows)&&rows.length<=10000);
 const capacity=replayUnclassifiedOutflowResolutionCapacity({businessId:root.businessId,itemId:root.itemId,originalCents:root.originalCents,actualOn:root.actualOn,groupSequence:root.originalGroupSequence,asOfOn},rows.map(row=>row.entry));
 let history=digest(root),remaining=BigInt(capacity.originalCents);
 for(const [index,row]of rows.entries()){
  const entry=capacity.entries[index]!;require(causes.has(entry.cause));
  if(['owner_distribution','bank_error_return','payable_settlement','transfer_dispatch'].includes(entry.cause))require(entry.economicOn===root.actualOn);
  require(exact(row,['entry','revision','previous_revision','unresolved_after','previous_history_sha256','history_sha256'])&&row.revision===String(index+1)&&row.previous_revision===(index===0?null:String(index))&&row.previous_history_sha256===history);
  remaining+=entry.action==='classify'?-BigInt(entry.cents):BigInt(entry.cents);
  history=digest(['crest.unclassified-resolution-chain.v1',history,row.entry]);
  require(row.history_sha256===history&&row.unresolved_after===remaining.toString());
 }
 require(capacity.unresolvedCents===remaining.toString());
 return Object.freeze({businessId:capacity.businessId,itemId:capacity.itemId,revision:String(rows.length),historySha256:history,classifiedCents:capacity.classifiedCents,unresolvedCents:capacity.unresolvedCents,resolutionEntries:rows.length,datedCapacityVerified:true as const,financialHistoryVerified:false as const,completeBackup:false as const});
}

// Source-specific SELECTs only. Exact-version/catalog admission remains the
// enclosing capture's responsibility; this collector grants no source admission.
export async function captureUnclassifiedResolutionHistories(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 require(isLiveRecoveryBackupSnapshot(snapshot)&&snapshot.databaseRole==='crest_backup_reader');signal.throwIfAborted();
 const query:RecoveryBackupSnapshot['query']=async(sql,args)=>{require(isLiveRecoveryBackupSnapshot(snapshot));signal.throwIfAborted();const result=await snapshot.query(sql,args);signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));return result;};
 const mode=(await query("SELECT current_setting('transaction_read_only') AS read_only,current_setting('transaction_isolation') AS isolation")).rows[0];require(mode?.read_only==='on'&&mode.isolation==='repeatable read');
 const roots=(await query(`SELECT i.kind,to_char(transaction_timestamp() AT TIME ZONE b.timezone,'YYYY-MM-DD') AS as_of_on,
  jsonb_build_object('profile','crest.unclassified-resolution-root.v1','businessId',i.business_id,'itemId',i.id,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'originalEventId',i.event_id,'originalOperationId',i.operation_id,'originalGroupSequence',g.commit_sequence::text,'originalCaptureSha256',i.request->>'sourceSha256','clearingMappingId',i.clearing_mapping_id) AS root
 FROM crest.unclassified_money_items i LEFT JOIN crest.financial_events e ON(e.business_id,e.id)=(i.business_id,i.event_id)
 LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 LEFT JOIN crest.businesses b ON b.id=i.business_id ORDER BY i.business_id,i.id LIMIT 10001`)).rows;
 require(roots.length<=10000);const proofs=[];let totalEntries=0,totalBytes=0;
 for(const row of roots){
  require(row.kind==='outflow'&&typeof row.as_of_on==='string');
  const rows=(await query(`SELECT jsonb_build_object('id',r.id,'businessId',r.business_id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'groupSequence',g.commit_sequence::text,'eventSequence',e.event_sequence,'componentSequence',r.component_sequence,'action',r.action,'cause',r.cause,'cents',r.cents::text,'effectiveOn',to_char(e.effective_on,'YYYY-MM-DD'),'economicOn',to_char(r.economic_on,'YYYY-MM-DD'),'reversesId',r.reverses_id,'originalSourceSha256',r.original_source_sha256,'sourceSha256',r.source_sha256,'moneyEvidence',CASE WHEN r.money_movement_id IS NULL THEN NULL ELSE jsonb_build_object('externalEvidenceId',r.external_evidence_id,'moneyMovementId',r.money_movement_id,'signedCents',mm.signed_cents::text) END) AS entry,
   r.revision::text,r.previous_revision::text,r.unresolved_after::text,r.previous_history_sha256,r.history_sha256
  FROM crest.unclassified_outflow_resolutions r LEFT JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id)
  LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.money_movements mm ON(mm.business_id,mm.id)=(r.business_id,r.money_movement_id)
  WHERE(r.business_id,r.item_id)=($1,$2) ORDER BY g.commit_sequence,e.event_sequence,r.component_sequence LIMIT 10001`,[row.root.businessId,row.root.itemId])).rows as Row[];
  totalEntries+=rows.length;totalBytes+=Buffer.byteLength(JSON.stringify(rows));require(totalEntries<=100000&&totalBytes<=33554432);
  proofs.push(verifyUnclassifiedResolutionChain(row.root,row.as_of_on,rows));
 }
 const count=(await query('SELECT count(*)::text AS count FROM crest.unclassified_outflow_resolutions')).rows[0];require(count?.count===String(totalEntries));
 return Object.freeze({items:proofs.length,resolutionEntries:totalEntries,proofs:Object.freeze(proofs),financialHistoryVerified:false as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
