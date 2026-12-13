import {moneyChannelCents} from '../bookkeeping/finance-money-channel-contract';
import {customerDate} from '../customer/customer-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import type {ReconciliationWorkspace} from '../bookkeeping/reconciliation-workspace-contract';
import {parseReconciliationReview} from '../bookkeeping/statement-reconciliation-contract';
import type {ReconciliationReview} from '../bookkeeping/statement-reconciliation-contract';
export type OrdinaryMatch={statementRowId:string;movementId:string;signedCents:string};
export type OpeningMatch=ReconciliationReview['openingAllocations'][number];
export type TimingNote=ReconciliationReview['timingEvidence'][number];
export const reconciliationSourceKey=(source:ReconciliationWorkspace['sources'][number])=>source.kind==='movement'?'movement:'+source.movementId:JSON.stringify(['opening',source.reference,source.sha256]);
export const reconciliationNoteKey=(note:TimingNote)=>note.kind==='movement'?'movement:'+note.movementId:JSON.stringify(['opening',note.reference,note.sha256]);
export function reconciliationEditor(workspace:ReconciliationWorkspace,ordinary:readonly OrdinaryMatch[],opening:readonly OpeningMatch[]){
 const rows=new Map(workspace.rows.map(row=>[row.id,{...row,remaining:BigInt(row.signedCents)}])),sources=new Map(workspace.sources.map(source=>[reconciliationSourceKey(source),{...source,remaining:BigInt(source.cents)}]));
 const issues=new Set<string>(),pairs=new Set<string>();
 for(const item of [...ordinary.map(row=>({...row,key:'movement:'+row.movementId})),...opening.map(row=>({...row,key:JSON.stringify(['opening',row.reference,row.sha256])}))]){
  const row=rows.get(item.statementRowId),source=sources.get(item.key),pair=JSON.stringify([item.statementRowId,item.key]);
  if(pairs.has(pair))issues.add('A source is matched to the same statement row more than once.');pairs.add(pair);
  if(!row||!source||!moneyChannelCents(item.signedCents)||item.signedCents==='0'){issues.add('A match is no longer available. Remove it and review the current sources.');continue;}
  const cents=BigInt(item.signedCents);if(cents*BigInt(row.signedCents)<=0n||cents*BigInt(source.cents)<=0n||source.effectiveOn>row.statementOn)issues.add('A match has the wrong direction or a later source date.');
  row.remaining-=cents;source.remaining-=cents;
 }
 for(const row of rows.values())if(row.remaining!==0n&&row.remaining*BigInt(row.signedCents)<0n||row.remaining>0n&&row.remaining>BigInt(row.signedCents)&&BigInt(row.signedCents)>0n)issues.add('A statement row is matched beyond its available amount.');
 for(const source of sources.values())if(source.remaining!==0n&&source.remaining*BigInt(source.cents)<0n||source.remaining>0n&&source.remaining>BigInt(source.cents)&&BigInt(source.cents)>0n)issues.add('A source is matched beyond its available amount.');
 return {rows:Array.from(rows.values()),sources:Array.from(sources.values()),issues:Array.from(issues),outstanding:Array.from(sources.values()).filter(source=>source.remaining!==0n),allRowsMatched:Array.from(rows.values()).every(row=>row.remaining===0n)};
}
export function reconciliationEditorReview(workspace:ReconciliationWorkspace,ordinary:readonly OrdinaryMatch[],opening:OpeningMatch[],notes:TimingNote[]){
 const model=reconciliationEditor(workspace,ordinary,opening);if(!workspace.draft||model.issues.length||JSON.stringify(ordinary)!==JSON.stringify(workspace.draft.allocations))throw Error('STATEMENT_RECONCILIATION_REVIEW_REQUIRED');
 const active=new Set(model.outstanding.map(reconciliationSourceKey));
 return parseReconciliationReview({statementId:workspace.statement.statementId,draftRevision:workspace.draft.revision,previousReconciliationId:workspace.preparation.previous?.reconciliationId??null,openingAllocations:opening,
  timingEvidence:notes.map(note=>({...note,reason:note.reason.trim()})).filter(note=>active.has(reconciliationNoteKey(note))&&customerDate(note.expectedClearOn)&&note.expectedClearOn>workspace.statement.endsOn&&financeAccountReviewReason(note.reason))});
}
export function reconciliationDollars(value:string){const match=/^(-?)(0|[1-9][0-9]{0,16})(?:\.([0-9]{1,2}))?$/.exec(value.trim());if(!match)throw Error('Enter an amount with up to two decimal places.');const cents=BigInt(match[2]!)*100n+BigInt((match[3]??'').padEnd(2,'0'));const result=String(match[1]?-cents:cents);if(!moneyChannelCents(result)||result==='0')throw Error('Enter a nonzero amount within the available balance.');return result;}
