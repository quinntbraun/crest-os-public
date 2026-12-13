import {createHash, randomUUID} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {reviewPending} from '../../src/client/owner-review-pending';
import {emptyMapping, historyCents, inspectHistoryFile, mapHistory, parseStageData} from '../../src/reports/history-csv';
import {parseReviewFilter,parseReviewPage,parseReviewResult,parseReviewSave,reviewFilter} from '../../src/reports/owner-review';

const map={...emptyMapping,kind:'Type',customer:'Name',description:'Description',occurredOn:'Date',
  amountCents:'Amount',externalId:'ID'};
const header='\ufeffType,Name,Description,Date,Amount,ID,Ignored\r\n';
const record='JOB,"Test, House","First ""detail""\npreview",2024-02-29,90.6,T1,unused\r\n';
const inspect=(raw:string)=>inspectHistoryFile(new TextEncoder().encode(raw));
const operationId=randomUUID(),reviewEpoch=randomUUID(),businessId=randomUUID(),job=randomUUID();
const split={line:randomUUID(),cents:'1020'};
const command={kind:'cost' as const, reason:'Checked costs',previous:null,target:job,
  data:{parts:[split],complete:true,travelCents:'150'}};
const request={operationId,reviewEpoch,body:command};

describe('mapping historical evidence without mutating the books',()=>{
  it('preserves the original byte checksum and keeps unselected columns off the wire',async()=>{
    const raw=header+record;
    const file=await inspect(raw);
    const staged=mapHistory(file,map,'Legacy','dollars')[0]!;
    expect(staged.fileSha256).toBe(createHash('sha256').update(raw).digest('hex'));
    expect(staged.rows[0]).toEqual({row:'2',kind:'job',customer:'Test, House',description:'First "detail" preview',
      status:'',relatedId:'',occurredOn:'2024-02-29',amountCents:'9060',externalId:'T1'});
    expect(JSON.stringify(staged)).not.toContain('unused');
    expect(()=>parseStageData({...staged,rows:[{...staged.rows[0],relatedId:'not selected'}]})).toThrow();
  });
  it.each(['','A,a\n1,2','A,B\n1','A,B\n"unclosed,x','A,B\r3,4','A,B\n1,2\0','A,A\n1,2'])('refuses ambiguous input %#',async input=>{
    await expect(inspect(input)).rejects.toThrow();
  });
  it('bounds every batch and keeps stable CSV record numbers through embedded newlines',async()=>{
    const file=await inspect(header+record.repeat(132));
    const chunks=mapHistory(file,map,'Earlier system','dollars');
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    expect(chunks.flatMap(batch=>batch.rows.map(r=>Number(r.row)))).toEqual(Array.from({length:132},(_,i)=>i+2));
    for (const chunk of chunks) expect(parseStageData(chunk)).toBe(chunk);
    expect(()=>mapHistory(file,{...map,kind:'Name'},'Earlier system','dollars')).toThrow();
    expect(()=>mapHistory(file,{...map,customer:null},'Earlier system','dollars')).toThrow();
  });
  it('rejects suspected payment details before upload',async()=>{
    const file=await inspect(header+record.replace('Test, House','4242 4242 4242 4242'));
    expect(()=>mapHistory(file,map,'Legacy','dollars')).toThrow('HISTORY_RESTRICTED_ROW_2');
  });
  it('converts exact dollars or cents without guessing currency or silently rounding',()=>{
    expect(historyCents('20.41','dollars')).toBe('2041');
    expect(historyCents('-0.01','dollars')).toBe('-1');
    expect(historyCents('00125','cents')).toBe('125');
    expect(historyCents('','dollars')).toBe('');
    for(const x of ['1.001','1e2','$30','1,000.00','0x1','NaN'])expect(historyCents(x,'dollars')).toBe('Invalid amount');
  });
});

describe('review writes and ambiguous replies',()=>{
  it('validates tenant, epoch, amount, audit and operation on the committed receipt',()=>{
    const saved={schemaVersion:1,profile:'crest.owner-review.v1',businessId,operationId,actorId:randomUUID(),
      recoveryEpoch:reviewEpoch,auditEventId:randomUUID(),sequence:'1',financialEffect:false,recordedAt:'2026-01-02T01:22:33.48+00:00',
      ...command,data:{...command.data,customer:'Synthetic',assignedCents:'1020',parts:[{...split,
        name:'Supplies',account:'5100',event:randomUUID(),amount:'1300',date:'2025-12-02'}]}};
    const ok={state:'committed',receipt:saved};
    expect(parseReviewResult(ok,businessId,request)).toEqual(ok);
    for(const patch of [{businessId:randomUUID()},{operationId:randomUUID()},{recoveryEpoch:randomUUID()},
      {target:randomUUID()},{reason:'Changed'},{financialEffect:true},{data:{...saved.data,assignedCents:'0'}},
      {data:{...saved.data,parts:[{...saved.data.parts[0],amount:'1000'}]}},{data:{...saved.data,complete:false}}]) {
      expect(()=>parseReviewResult({...ok,receipt:{...saved,...patch}},businessId,request)).toThrow();
    }
  });
  it('rejects unknown fields, repeated lines, zero splits, lost versions and incorrect scopes',()=>{
    expect(parseReviewSave(request)).toBe(request);
    for(const patch of [{parts:[split,split]},{parts:[{...split,cents:'0'}]},{parts:[{...split,cents:'1.5'}]},
      {complete:'true'},{complete:null},{travelCents:'-1'},{post:true}]) {
      expect(()=>parseReviewSave({...request,body:{...command,data:{...command.data,...patch}}})).toThrow();
    }
    expect(()=>parseReviewFilter(reviewFilter('cost'))).toThrow();
    expect(()=>parseReviewFilter(reviewFilter('history',job))).toThrow();
    expect(()=>parseReviewSave({...request,body:{...command,previous:'0'}})).toThrow();
    const filter=reviewFilter('history');
    const page={...filter,profile:'crest.owner-review-page.v1',businessId,current:null,decision:null,
      total:0,rows:[],label:null,financialEffect:false};
    expect(parseReviewPage(page,businessId,filter)).toEqual(page);
    expect(()=>parseReviewPage({...page,total:1},businessId,filter)).toThrow();
    expect(()=>parseReviewPage({...page,financialEffect:true},businessId,filter)).toThrow();
  });
  it('stores only opaque IDs, never overwrites a pending reference or clears another attempt',()=>{
    let value:string|null=null;
    const pending=reviewPending({getItem:()=>value,setItem:(_,v)=>{value=v;},removeItem:()=>{value=null;}});
    const ref={businessId,reviewEpoch,operationId};
    pending.retain(ref);
    expect(value).toBe([businessId,reviewEpoch,operationId].join('/'));
    expect(()=>pending.retain({...ref,operationId:randomUUID()})).toThrow();
    expect(()=>pending.clear({...ref,businessId:randomUUID()})).toThrow();
    pending.clear(ref);
    expect(pending.read()).toBeNull();
    value='bad';
    expect(()=>pending.read()).toThrow();
  });
});
