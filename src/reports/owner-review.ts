import {customerDate, customerUuid as uuid, customerVersion, exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {fields, parseMapping, parseStageData, safeHistoryText} from './history-csv.ts';
import type {HistoryRow, StageData} from './history-csv.ts';

export const reviewFields = ['section', 'id', 'filter', 'offset'] as const;
export const reviewSaveFields = ['reviewEpoch','operationId','body'] as const;
export const reviewSections = ['cost','duplicate','history','batches','batch','lookup'] as const;
export type ReviewSection = typeof reviewSections[number];
export type ReviewFilter = Readonly<{section: ReviewSection; id: string | null; filter: string; offset: number}>;
export function reviewFilter(section: ReviewSection, id: string | null = null): ReviewFilter {
  return {section,id,filter:'',offset:0};
}

type Split = Readonly<{line: string; cents: string}>;
export type CostInput = Readonly<{parts: readonly Split[]; complete: boolean; travelCents: string | null}>;
type Decision = 'approve' | 'discard';
type Mutation =
  | {kind: 'cost'; target: string; previous: string | null; data: CostInput}
  | {kind: 'duplicate'; target: string; previous: string | null; data: {original: string | null}}
  | {kind: 'stage'; target: null; previous: null; data: StageData}
  | {kind: 'decide'; target: string; previous: null; data: {decision: Decision}}
  | {kind: 'retire'; target: null; previous: null; data: Record<string,never>};
export type ReviewCommand = Readonly<Mutation & {reason: string}>;
export type ReviewSave = Readonly<{reviewEpoch: string; operationId: string; body: ReviewCommand}>;
type SavedSplit = Split & Readonly<{date: string; account: string; name: string; event: string; amount: string}>;
type ReviewedCost = Omit<CostInput,'parts'> & Readonly<{
  parts: readonly SavedSplit[]; assignedCents: string; customer: string;
}>;
export type PreviewRow = HistoryRow & Readonly<{
  result: 'create' | 'similar' | 'match' | 'reject' | 'conflict'; issue: string | null; fingerprint: string;
}>;
export type Preview = Omit<StageData,'rows'> & Readonly<{rows: readonly PreviewRow[]; mappingVersion: 1; currency: 'USD'}>;
type Result =
  | {kind:'cost'; data:ReviewedCost}
  | {kind:'duplicate'; data:{original: string | null}}
  | {kind:'stage'; data:Preview}
  | {kind:'decide'; data:{decision: Decision; fileSha256: string; accepted: number}}
  | {kind:'retire'; data:Record<string,never>};
export type Receipt = Readonly<Result & {
  profile: 'crest.owner-review.v1'; schemaVersion: 1; businessId: string; operationId: string;
  actorId: string; auditEventId: string; recoveryEpoch: string; target: string; previous: string | null;
  sequence: string; reason: string; recordedAt: string; financialEffect: false;
}>;
export type CostLine = Omit<SavedSplit,'cents'> & Readonly<{
  template: string; available: string; origin: string | null; assigned: string;
}>;
export type OriginalLead = Readonly<{id:string; label:string; created_at:string; state:string; source:string | null}>;
export type HistoryEvidence = Readonly<{
  batch:string; source:string; file_sha256:string; approved_at:string; item:PreviewRow;
}>;
export type HistoryBatch = Readonly<{id:string; source:string; staged:string; count:number; status: Decision | 'pending'}>;
type Page<S extends ReviewSection,R,C,D = null> = Readonly<{
  section:S; rows:readonly R[]; current:C; decision:D;
}>;
export type ReviewPage = ReviewFilter & Readonly<{
  profile:'crest.owner-review-page.v1'; businessId:string; label:string | null; total:number; financialEffect:false;
}> & (
  | Page<'cost',CostLine,Extract<Receipt, {kind:'cost'}> | null>
  | Page<'duplicate',OriginalLead,Extract<Receipt, {kind:'duplicate'}> | null>
  | Page<'batches',HistoryBatch,null>
  | Page<'history',HistoryEvidence,null>
  | Page<'batch',never,Extract<Receipt, {kind:'stage'}>,Decision | 'pending'>
  | Page<'lookup',never,Receipt | null>
);

function check(value: unknown): asserts value {
  if (!value) throw Error('OWNER_REVIEW_INVALID');
}
const optionalId = (v:unknown) => v === null || uuid(v);
const hash = (v:unknown) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const pgTime = (v:unknown) => typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(v) && Number.isFinite(Date.parse(v));
const count = (v:unknown, max = 2147483647): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
const text = (v:unknown, max=512) => typeof v === 'string' && v.length>0 && v.length<=max && !/[\p{Cc}\p{Cs}]/u.test(v);
const integer = (v:unknown):v is string => typeof v==='string' && /^(?:0|-?[1-9]\d{0,24})$/.test(v);
const decision = (v:unknown) => v === 'approve' || v === 'discard';
const status = (v:unknown) => v === 'pending' || decision(v);

export function parseReviewFilter(value: unknown): ReviewFilter {
  check(exact(value,reviewFields) && reviewSections.some(s => value.section===s) && optionalId(value.id) &&
    ((value.id===null) === (value.section==='history'||value.section==='batches')) &&
    typeof value.filter==='string' && value.filter.length<=160 && !/[\p{Cc}\p{Cs}]/u.test(value.filter) &&
    count(value.offset) && value.offset%25===0 &&
    (!['batch','lookup'].includes(String(value.section)) || (value.offset===0 && !value.filter)));
  return value as ReviewFilter;
}
const lineKeys = ['line','date','name','account','event','amount'];
function checkLine(row:Record<string,unknown>) {
  check(uuid(row.line) && customerDate(row.date) && text(row.name) && text(row.account) && uuid(row.event) &&
    integer(row.amount) && row.amount!=='0');
}
function canAllocate(value:string, limit:string) {
  const cents=BigInt(value), available=BigInt(limit);
  return available<0n ? cents<=0n && cents>=available : cents>=0n && cents<=available;
}
function checkCost(data:unknown, saved:boolean) {
  const keys = ['parts','complete','travelCents'];
  check(exact(data,saved?[...keys,'assignedCents','customer']:keys) && typeof data.complete==='boolean' &&
    (data.travelCents===null || typeof data.travelCents==='string' && /^[1-9]\d{0,14}$/.test(data.travelCents)) &&
    Array.isArray(data.parts) && data.parts.length<=64);
  const lines = new Set<string>();
  let sum=0n;
  for (const part of data.parts) {
    check(exact(part,saved?[...lineKeys,'cents']:['line','cents']) && uuid(part.line) &&
      !lines.has(part.line) && typeof part.cents==='string' && /^-?[1-9]\d{0,17}$/.test(part.cents));
    if (saved) {
      checkLine(part);
      check(integer(part.amount) && canAllocate(part.cents,part.amount));
    }
    lines.add(part.line);
    sum+=BigInt(part.cents);
  }
  if (saved) check(String(sum)===data.assignedCents && text(data.customer));
}
export function parseReviewSave(value:unknown):ReviewSave {
  check(exact(value,reviewSaveFields) && uuid(value.reviewEpoch) && uuid(value.operationId) &&
    exact(value.body,['kind','target','previous','reason','data']));
  const {kind,target,previous,reason,data}=value.body;
  check(optionalId(previous) && (previous===null || kind==='cost' || kind==='duplicate') &&
    safeHistoryText(reason,600) && reason && optionalId(target) &&
    ((target===null)===(kind==='stage'||kind==='retire')));
  switch (kind) {
    case 'cost': checkCost(data,false); break;
    case 'duplicate': check(exact(data,['original']) && optionalId(data.original) && data.original!==target &&
      (data.original!==null||previous!==null)); break;
    case 'stage': parseStageData(data); break;
    case 'decide': check(exact(data,['decision']) && decision(data.decision)); break;
    case 'retire': check(exact(data,[])); break;
    default: throw Error('OWNER_REVIEW_INVALID');
  }
  return value as ReviewSave;
}

function checkPreviewRow(row:unknown): asserts row is PreviewRow {
  check(exact(row,[...fields,'row','result','issue','fingerprint']) &&
    typeof row.row==='string' && /^[1-9]\d{0,6}$/.test(row.row) && Number(row.row)>1 &&
    hash(row.fingerprint) && fields.every(f=>safeHistoryText(row[f],2048)) &&
    typeof row.result==='string' && ['create','similar','match','reject','conflict'].includes(row.result));
  if(row.result==='reject') {
    check(typeof row.issue==='string' &&
      ['kind','date','customer','description','reference','amount','text'].includes(row.issue));
    return;
  }
  check(row.issue===null && typeof row.kind==='string' && ['job','quote','invoice','payment'].includes(row.kind) &&
    customerDate(row.occurredOn) && row.occurredOn>='1900-01-01' && text(row.customer,180) && text(row.description,500) &&
    (row.amountCents==='' || integer(row.amountCents)));
}
function checkPreview(data:unknown) {
  check(exact(data,['source','mapping','amountUnit','fileSha256','rows','currency','mappingVersion']) &&
    data.mappingVersion===1 && data.currency==='USD' && hash(data.fileSha256) &&
    (data.amountUnit==='dollars'||data.amountUnit==='cents') && safeHistoryText(data.source,80) && data.source &&
    Array.isArray(data.rows) && data.rows.length>0 && data.rows.length<=64);
  const mapping=parseMapping(data.mapping);
  let last=1;
  for (const row of data.rows) {
    checkPreviewRow(row);
    check(Number(row.row)>last && fields.every(f=>mapping[f]!==null||row[f]===''));
    last=Number(row.row);
  }
}
export function parseReviewReceipt(value:unknown,business:string):Receipt {
  check(exact(value,['schemaVersion','profile','businessId','operationId','actorId','auditEventId','recoveryEpoch','kind',
    'target','previous','sequence','reason','data','recordedAt','financialEffect']) &&
    value.schemaVersion===1 && value.profile==='crest.owner-review.v1' && value.businessId===business &&
    uuid(value.operationId) && uuid(value.actorId) && uuid(value.auditEventId) && uuid(value.recoveryEpoch) &&
    uuid(value.target) && optionalId(value.previous) && customerVersion(value.sequence) &&
    (value.previous===null)===(value.sequence==='1') && safeHistoryText(value.reason,600) && value.reason &&
    pgTime(value.recordedAt) && value.financialEffect===false);
  const data=value.data;
  switch(value.kind) {
    case 'cost': checkCost(data,true); break;
    case 'duplicate': check(exact(data,['original']) && optionalId(data.original) && data.original!==value.target); break;
    case 'stage': check(value.target===value.operationId); checkPreview(data); break;
    case 'decide': check(exact(data,['decision','accepted','fileSha256']) && decision(data.decision) &&
      hash(data.fileSha256) && count(data.accepted,64) && (data.decision==='approve'||data.accepted===0)); break;
    case 'retire': check(value.target===value.operationId && exact(data,[])); break;
    default: throw Error('OWNER_REVIEW_INVALID');
  }
  return value as Receipt;
}

const conflicts=['operation','revision','allocation','original','preview'] as const;
export type ReviewResult = Readonly<{state:'committed'; receipt:Receipt} | {state:'conflict'; reason:typeof conflicts[number]}>;
export function parseReviewResult(value:unknown,business:string,request:ReviewSave):ReviewResult {
  if(exact(value,['state','reason']) && value.state==='conflict') {
    check(conflicts.some(c=>c===value.reason));
    return value as ReviewResult;
  }
  check(exact(value,['state','receipt']) && value.state==='committed');
  const saved=parseReviewReceipt(value.receipt,business);
  const body=request.body;
  check(request.operationId===saved.operationId && request.reviewEpoch===saved.recoveryEpoch);
  if(body.kind!=='retire') {
    check(body.kind===saved.kind && (body.target??request.operationId)===saved.target &&
      body.reason===saved.reason && body.previous===saved.previous);
    if(body.kind==='cost' && saved.kind==='cost') {
      const parts=new Map(saved.data.parts.map(part=>[part.line,part.cents]));
      check(body.data.complete===saved.data.complete && body.data.travelCents===saved.data.travelCents &&
        body.data.parts.length===parts.size && body.data.parts.every(p=>parts.get(p.line)===p.cents));
    }
    if(body.kind==='duplicate' && saved.kind==='duplicate') check(body.data.original===saved.data.original);
    if(body.kind==='decide' && saved.kind==='decide') check(body.data.decision===saved.data.decision);
    if(body.kind==='stage' && saved.kind==='stage') {
      const actual=saved.data;
      check(body.data.fileSha256===actual.fileSha256 && body.data.source===actual.source &&
        body.data.amountUnit===actual.amountUnit && fields.every(f=>body.data.mapping[f]===actual.mapping[f]) &&
        body.data.rows.length===actual.rows.length && body.data.rows.every((row,i)=>
          row.row===actual.rows[i]!.row && fields.every(f=>row[f]===actual.rows[i]![f])));
    }
  }
  return {state:'committed',receipt:saved};
}

export function parseReviewPage(value:unknown,business:string,request:ReviewFilter):ReviewPage {
  check(exact(value,['profile','businessId',...reviewFields,'total','rows','label','current','decision','financialEffect']) &&
    value.profile==='crest.owner-review-page.v1' && value.businessId===business && value.financialEffect===false &&
    reviewFields.every(f=>value[f]===request[f]) && count(value.total) && Array.isArray(value.rows) &&
    value.rows.length===Math.min(25,Math.max(0,value.total-request.offset)));
  const saved=value.current===null ? null : parseReviewReceipt(value.current,business);
  const {section,id}=request;
  check(section==='batch' ? status(value.decision) : value.decision===null);
  if (section==='cost'||section==='duplicate') {
    check(text(value.label) && (!saved || saved.target===id && saved.kind===section));
  } else {
    check(value.label===null);
    if(section==='batch') check(value.total===0 && saved?.kind==='stage' && saved.operationId===id);
    else if(section==='lookup') check(value.total===0 && (!saved||saved.operationId===id));
    else check(!saved);
  }
  const seen=new Set<string>();
  for(const row of value.rows) {
    let key:string;
    if(section==='cost') {
      check(exact(row,[...lineKeys,'available','assigned','template','origin']) && uuid(row.line) &&
        text(row.template) && optionalId(row.origin) && integer(row.available) && row.available!=='0' &&
        integer(row.assigned) && integer(row.amount) && canAllocate(row.available,row.amount) && canAllocate(row.assigned,row.available));
      checkLine(row);
      key=row.line;
    } else if(section==='duplicate') {
      check(exact(row,['id','label','source','state','created_at']) && uuid(row.id) && row.id!==id && text(row.label) &&
        (row.source===null || text(row.source)) && text(row.state) && pgTime(row.created_at));
      key=row.id;
    } else if(section==='batches') {
      check(exact(row,['id','source','staged','count','status']) && uuid(row.id) && safeHistoryText(row.source,80) &&
        pgTime(row.staged) && count(row.count,64) && row.count>0 && status(row.status));
      key=row.id;
    } else {
      check(section==='history' && exact(row,['batch','source','file_sha256','approved_at','item']) &&
        uuid(row.batch) && safeHistoryText(row.source,80) && hash(row.file_sha256) && pgTime(row.approved_at));
      checkPreviewRow(row.item);
      check(row.item.result==='create' || row.item.result==='similar');
      key=row.batch+'/'+row.item.row;
    }
    check(!seen.has(key));
    seen.add(key);
  }
  return value as ReviewPage;
}
