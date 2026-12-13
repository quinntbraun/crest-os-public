import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseCustodyReviewHistory,parseCustodyReviewHistoryRequest} from '../../src/bookkeeping/owner-custody-review-history-contract';
import {readCustodyReviewHistory} from '../../src/bookkeeping/owner-custody-review-history';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),request={channelId:id(2),beforeSequence:null as string|null},row={reviewId:id(3),operationId:id(4),recoveryEpoch:id(5),sequence:'9007199254740993',channelId:request.channelId,fromExclusiveOn:'2026-06-30',throughOn:'2026-07-31',priorReviewId:null,predecessorReviewId:null,reason:'Synthetic owner reviewed original business evidence',createdAt:'2026-11-28T00:00:00.000001Z'},page={schemaVersion:1,businessId:business,...request,rows:[row],hasMore:false};
it('retains exact large sequence numbers and scoped original references without claiming approval',()=>{
 const result=parseCustodyReviewHistory(page,business,request);expect(result.rows[0]!.sequence).toBe('9007199254740993');expect(result.rows[0]!.reference).toEqual({reviewId:id(3),operationId:id(4),recoveryEpoch:id(5)});expect(result.nextBeforeSequence).toBeNull();
 expect(()=>parseCustodyReviewHistory({...page,rows:[{...row,closeAuthorized:true}]},business,request)).toThrow();
});
it('requires exact business, account, cursor, descending order and unique original identities',()=>{
 for(const value of [{...page,businessId:id(7)},{...page,channelId:id(7)},{...page,beforeSequence:'99'},{...page,rows:[row,row]},{...page,rows:[{...row,channelId:id(7)}]},{...page,rows:[row,{...row,reviewId:id(8),sequence:'9007199254740994'}]},{...page,hasMore:true}])expect(()=>parseCustodyReviewHistory(value,business,request)).toThrow();
 const cursor={...request,beforeSequence:row.sequence};expect(()=>parseCustodyReviewHistory({...page,...cursor},business,cursor)).toThrow();
});
it('bounds pages and bigint cursors without accepting alternate input fields',()=>{
 for(const value of [{...request,beforeSequence:'0'},{...request,beforeSequence:'9223372036854775808'},{...request,beforeSequence:1},{...request,limit:1000}])expect(()=>parseCustodyReviewHistoryRequest(value)).toThrow();
 const rows=Array.from({length:25},(_,index)=>({...row,reviewId:id(20+index),operationId:id(60+index),sequence:String(100-index)}));const parsed=parseCustodyReviewHistory({...page,rows,hasMore:true},business,request);expect(parsed.nextBeforeSequence).toBe('76');expect(()=>parseCustodyReviewHistory({...page,rows:[...rows,{...row,reviewId:id(90),sequence:'1'}]},business,request)).toThrow();
});
it('refuses crossed authenticated scope before running any history query',async()=>{
 const query=vi.fn(async()=>page),args=[Buffer.from('synthetic'),id(6),id(7),'synthetic',id(8),id(9),new Date(),business];
 await expect(readCustodyReviewHistory(query,args,id(10),request)).rejects.toThrow();expect(query).not.toHaveBeenCalled();expect(await readCustodyReviewHistory(query,args,business,request)).toEqual(page);expect(query).toHaveBeenCalledOnce();
});
