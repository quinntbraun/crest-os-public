// Held172 construction only. No registered-source or runtime admission.
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';
import {currentClosingExport173History} from './current-closing-export173-identity.ts';
import {normalizeOwnerOpeningReasonDefinition} from './owner-opening-reason-definition.ts';
import {ownerExternalAliasAppendPolicy,normalizeOwnerExternalAliasAppendPolicy} from './owner-external-alias-policy-definition.ts';
type Row={kind:string;name:string;definition:Record<string,unknown>};
function require(value:unknown):asserts value{if(!value)throw Error('HELD172_SCHEMA_PRESENTATION_REQUIRED');}
export function held172HistoryMatches(rows:readonly {version:string;name:string}[]){
 return currentPeriodClosing172History(rows);
}
async function normalizeClosingSchemaPresentation(snapshot:RecoveryBackupSnapshot,source:readonly Row[],signal:AbortSignal,currentClosing173:boolean){
 require(isLiveRecoveryBackupSnapshot(snapshot));signal.throwIfAborted();
 const history=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 174')).rows as {version:string;name:string}[];
 require(currentClosing173?currentClosingExport173History(history):held172HistoryMatches(history));require(source.length>0&&source.length<=32768);
 const rows=structuredClone(source) as Row[];
 const targets=[
  ['owner_capital_return_reversals','owner_capital_return_reversals_reason_check'],
  ['owner_actual_capital_returns','owner_actual_capital_returns_reason_check'],
  ['accounting_period_reopenings','accounting_period_reopenings_reason_check'],
  ['accounting_period_closes','accounting_period_closes_reason_check']
 ];
 for(const [table,name]of targets){
  signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));
  // Resolve the complete identity, including the full constraint name. The
  // historical catalog's 63-byte name is never sufficient to choose a row.
  const observed=(await snapshot.query("SELECT format('%I.%I.%I',n.nspname,c.relname,k.conname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,k.conname)::name::text AS catalog_name,jsonb_build_object('kind',k.contype,'definition',pg_get_constraintdef(k.oid,false),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred,'noInherit',k.connoinherit) AS definition FROM pg_constraint k JOIN pg_namespace n ON n.oid=k.connamespace JOIN pg_class c ON c.oid=k.conrelid WHERE n.nspname='crest' AND c.relname=$1 AND k.conname=$2",[table,name])).rows;
  require(observed.length===1&&observed[0].full_name==='crest.'+table+'.'+name);
  const matches=rows.filter(row=>row.kind==='constraint'&&row.name===observed[0].catalog_name&&isDeepStrictEqual(row.definition,observed[0].definition));
  require(matches.length===1&&matches[0]!.definition.kind==='c');
  matches[0]!.definition.definition=normalizeOwnerOpeningReasonDefinition(matches[0]!.definition.definition);
  const indexes=rows.flatMap((row,index)=>row.kind==='constraint'&&row.name===observed[0].catalog_name?[index]:[]),group=indexes.map(index=>rows[index]!);
  require(group.length<=256);const encoded=JSON.stringify(group.map(row=>row.definition));require(Buffer.byteLength(encoded)<=1048576);
  const order=(await snapshot.query('SELECT ordinality::integer AS position FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY ORDER BY value::text COLLATE "C",ordinality',[encoded])).rows.map(row=>row.position as number);
  require(order.length===group.length&&new Set(order).size===group.length&&order.every(position=>Number.isInteger(position)&&position>=1&&position<=group.length));
  indexes.forEach((index,position)=>{rows[index]=group[order[position]!-1]!;});
 }
 const policies=rows.filter(row=>row.kind==='policy'&&row.name===ownerExternalAliasAppendPolicy);require(policies.length===1);
 policies[0]!.definition.check=normalizeOwnerExternalAliasAppendPolicy(policies[0]!.definition.check);
 signal.throwIfAborted();require(isLiveRecoveryBackupSnapshot(snapshot));
 const encoded=JSON.stringify(rows);require(Buffer.byteLength(encoded)<=16777216);
 return Object.freeze({profile:currentClosing173?'crest.closing-export173-schema-presentation.v1' as const:'crest.held172-schema-presentation.v1' as const,objectCount:rows.length,sha256:createHash('sha256').update(encoded).digest('hex'),normalRecoveryAdmission:false as const,completeBackup:false as const});
}

export async function normalizeHeld172SchemaPresentation(snapshot:RecoveryBackupSnapshot,source:readonly Row[],signal:AbortSignal){return normalizeClosingSchemaPresentation(snapshot,source,signal,false);}
export async function normalizeCurrentClosing173SchemaPresentation(snapshot:RecoveryBackupSnapshot,source:readonly Row[],signal:AbortSignal){return normalizeClosingSchemaPresentation(snapshot,source,signal,true);}
