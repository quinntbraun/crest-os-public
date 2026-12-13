import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mock=vi.hoisted(()=>({query:vi.fn(),end:vi.fn(),events:[] as string[]}));
vi.mock('pg',()=>({default:{Client:class{
 on(){return this;}once(){return this;}async connect(){}
 async end(){mock.events.push('end');return mock.end();}
 query(text:string,values?:unknown[]){mock.events.push(text);return mock.query(text,values);}
}}}));
import {financePreviewDatabase,sessionDatabase} from '../../src/security/session-database';
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const stage='SELECT crest_commands.stage_fictional_statement_import('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::date,$15::date,$16::bigint,$17::bigint,$18::text,$19::text,$20::text,$21::jsonb) AS result';
const config={environment:'test' as const,connectionString:'postgres://synthetic:synthetic@127.0.0.1:54322/crest_migrate_1234567890abcdef'};
const rejected=(code='23505',message='STATEMENT_IMPORT_FILE_ALREADY_RETAINED')=>Object.assign(new Error(message),{code,detail:'private parameters',hint:'private hint'});
beforeEach(()=>{vi.resetAllMocks();mock.events.length=0;mock.end.mockResolvedValue(undefined);mock.query.mockImplementation(async(text:string)=>{
 if(text.startsWith('SELECT current_user='))return {rows:[{allowed:true}]};
 if(text===stage)throw rejected();
 return {rows:[{result:null}],command:text==='ROLLBACK'?'ROLLBACK':text==='COMMIT'?'COMMIT':'SET'};
});});
const run=()=>financePreviewDatabase(config).commandTransaction(q=>q(stage,[]),new AbortController().signal);
it('reports a duplicate only after the exact failed command and acknowledged rollback',async()=>{
 const error=await run().catch(e=>e);expect(error).toMatchObject({message:'STATEMENT_IMPORT_FILE_ALREADY_RETAINED'});
 for(const key of ['code','detail','hint','cause'])expect(error).not.toHaveProperty(key);
 expect(mock.events.slice(-3)).toEqual([stage,'ROLLBACK','end']);expect(mock.events).not.toContain('COMMIT');
});
it.each(['failed','wrongAcknowledgement'])('keeps %s rollback unknown',async mode=>{
 const original=mock.query.getMockImplementation()!;
 mock.query.mockImplementation(async(text:string,...args:unknown[])=>{if(text==='ROLLBACK'){if(mode==='failed')throw Error('private failure');return {command:'COMMIT'};}return original(text,...args);});
 await expect(run()).rejects.toThrow('SESSION_DATABASE_FAILED');
});
it.each([['22023','STATEMENT_IMPORT_FILE_ALREADY_RETAINED'],['23505','private raw duplicate text']])('scrubs mismatched code or marker %s',async(code,message)=>{
 const original=mock.query.getMockImplementation()!;mock.query.mockImplementation(async(text:string,...args:unknown[])=>text===stage?Promise.reject(rejected(code,message)):original(text,...args));
 await expect(run()).rejects.toThrow('SESSION_DATABASE_FAILED');
});
it('does not translate a read-only call, another role, another statement or a callback error',async()=>{
 await expect(financePreviewDatabase(config)(stage,[],new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
 await expect(sessionDatabase(config).commandTransaction(q=>q(stage,[]),new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
 await expect(financePreviewDatabase(config).commandTransaction(async()=>{throw rejected();},new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
 const original=mock.query.getMockImplementation()!;mock.query.mockImplementation(async(text:string,...args:unknown[])=>text==='SELECT other AS result'?Promise.reject(rejected()):original(text,...args));
 await expect(financePreviewDatabase(config).commandTransaction(q=>q('SELECT other AS result',[]),new AbortController().signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
});
it('keeps cancellation during rollback unknown',async()=>{
 const controller=new AbortController(),original=mock.query.getMockImplementation()!;
 mock.query.mockImplementation(async(text:string,...args:unknown[])=>{if(text==='ROLLBACK')controller.abort();return original(text,...args);});
 await expect(financePreviewDatabase(config).commandTransaction(q=>q(stage,[]),controller.signal)).rejects.toThrow('SESSION_DATABASE_FAILED');
});

