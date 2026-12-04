import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({connect:vi.fn(),query:vi.fn(),end:vi.fn()}));
vi.mock('pg',async()=>{const {EventEmitter}=await import('node:events');return {default:{Client:class extends EventEmitter{connect=mock.connect;query=mock.query;async end(){await mock.end();this.emit('end');}}}};});
import {financePreviewDatabase,sessionDatabase} from '../../src/security/session-database';
const config={connectionString:'postgresql://u:p@127.0.0.1/crest_migrate_0000000000000000',environment:'test' as const};
beforeEach(()=>{vi.resetAllMocks();mock.connect.mockResolvedValue(undefined);mock.end.mockResolvedValue(undefined);mock.query.mockImplementation(async(sql:string)=>sql.includes('AS allowed')?{rows:[{allowed:true}]}:{rows:[],command:sql==='ROLLBACK'?'ROLLBACK':sql==='COMMIT'?'COMMIT':'SET'});});
it.each([undefined,'22023','23514','23505','40001','42501','54000'])('preserves only an exact known callback refusal after confirmed rollback (%s)',async code=>{
 const original=Object.assign(new Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED'),{...(code?{code}:{}),detail:'private SQL/credential',cause:Error('private cause')}),work=vi.fn(async()=>{throw original;});
 const failure=await financePreviewDatabase(config).commandTransaction(work,new AbortController().signal).catch(error=>error);
 expect(failure).toBeInstanceOf(Error);expect(failure).not.toBe(original);expect(failure.message).toBe('UNCLASSIFIED_MONEY_REVIEW_REQUIRED');expect(failure.cause).toBeUndefined();expect(failure.detail).toBeUndefined();expect(work).toHaveBeenCalledOnce();expect(mock.query.mock.calls.filter(([sql])=>sql==='ROLLBACK')).toHaveLength(1);
});
it('keeps unknown codes, messages and non-finance roles private',async()=>{
 for(const [database,error]of [[financePreviewDatabase(config),Object.assign(new Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED'),{code:'XX000'})],[financePreviewDatabase(config),Error('private unknown')],[sessionDatabase(config),Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED')]] as const){await expect(database.commandTransaction(async()=>{throw error;},new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');}
});
it('does not treat a lost COMMIT response or failed rollback as a safe refusal',async()=>{
 const original=Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED');mock.query.mockImplementation(async(sql:string)=>{if(sql==='COMMIT')throw original;return sql.includes('AS allowed')?{rows:[{allowed:true}]}:{rows:[],command:sql==='ROLLBACK'?'ROLLBACK':'SET'};});
 const work=vi.fn(async()=>true);await expect(financePreviewDatabase(config).commandTransaction(work,new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');expect(work).toHaveBeenCalledOnce();
 mock.query.mockImplementation(async(sql:string)=>sql.includes('AS allowed')?{rows:[{allowed:true}]}:{rows:[],command:'SET'});
 await expect(financePreviewDatabase(config).commandTransaction(async()=>{throw original;},new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
});
