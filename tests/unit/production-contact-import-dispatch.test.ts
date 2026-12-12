import {randomUUID} from 'node:crypto';
import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const db=vi.hoisted(()=>({settings:vi.fn(),connect:vi.fn(),query:vi.fn(),end:vi.fn()}));
vi.mock('pg',async()=>{const {EventEmitter}=await import('node:events');return {default:{Client:class extends EventEmitter{
 constructor(settings:unknown){super();db.settings(settings);}
 connect=db.connect;query=db.query;async end(){await db.end();this.emit('end');}
}}};});
import {createProductionCapabilities,productionContactImportCapabilities} from '../../src/security/production-capabilities';
import {createLegacyContactImportDispatcher} from '../../src/security/session-database';
const config=()=>{const businessId=randomUUID();return {environment:'production' as const,businessId,connectionString:'postgresql://worker:fictional-only@database.example.com/crest',productionCapabilities:createProductionCapabilities({productionActivation:'ready'},businessId,productionContactImportCapabilities)};};
const signal=()=>new AbortController().signal;
beforeEach(()=>{
 vi.clearAllMocks();db.connect.mockResolvedValue(undefined);db.end.mockResolvedValue(undefined);
 db.query.mockImplementation(async(text:string)=>{
  if(text.startsWith('SELECT current_user='))return {rows:[{allowed:true}]};
  if(text.includes('claim_legacy_contact_application('))return {rows:[{result:'claimed'}]};
  if(text.startsWith('SELECT crest_commands.'))return {rows:[{result:true}]};
  return {rows:[],command:text==='COMMIT'?'COMMIT':undefined};
 });
});
it('uses verified TLS and a closed worker role, then runs only its committed claim lease',async()=>{
 expect(await createLegacyContactImportDispatcher(config())(signal())).toBe(true);
 expect(db.settings).toHaveBeenCalledTimes(2);
 for(const [settings]of db.settings.mock.calls)expect(settings).toMatchObject({ssl:{rejectUnauthorized:true},options:'-c role=crest_legacy_contact_dispatch',statement_timeout:240000,query_timeout:245000});
 const commands=db.query.mock.calls.filter(([sql])=>sql.startsWith('SELECT crest_commands.'));
 expect(commands.map(([sql])=>sql)).toEqual(['SELECT crest_commands.claim_legacy_contact_application($1::uuid) AS result','SELECT crest_commands.run_claimed_legacy_contact_application($1::uuid) AS result']);
 expect(commands[1]?.[1]).toEqual(commands[0]?.[1]);
 expect(db.query.mock.calls.filter(([sql])=>sql==='COMMIT')).toHaveLength(2);
});
it('does not run an import when the worker role guard refuses the connection',async()=>{
 db.query.mockResolvedValue({rows:[{allowed:false}]});
 await expect(createLegacyContactImportDispatcher(config())(signal())).rejects.toThrow('SESSION_DATABASE_FAILED');
 expect(db.query.mock.calls.some(([sql])=>sql.startsWith('SELECT crest_commands.'))).toBe(false);
});
it('releases only its own lease after a failed run and never repeats application',async()=>{
 const normal=db.query.getMockImplementation()!;
 db.query.mockImplementation(async(text:string,...args:unknown[])=>{if(text.includes('run_claimed_legacy_contact_application'))throw Error('private database detail');return normal(text,...args);});
 await expect(createLegacyContactImportDispatcher(config())(signal())).rejects.toThrow(/^SESSION_DATABASE_FAILED$/);
 const commands=db.query.mock.calls.filter(([sql])=>sql.startsWith('SELECT crest_commands.'));
 expect(commands).toHaveLength(3);expect(commands[2]?.[0]).toContain('release_legacy_contact_application');
 expect(commands[1]?.[1]).toEqual(commands[0]?.[1]);expect(commands[2]?.[1]).toEqual(commands[0]?.[1]);
 expect(db.query.mock.calls.filter(([sql])=>sql.includes('run_claimed_legacy_contact_application'))).toHaveLength(1);
});
it('refuses an aborted tick before connecting',async()=>{
 const controller=new AbortController();controller.abort();
 await expect(createLegacyContactImportDispatcher(config())(controller.signal)).rejects.toThrow();expect(db.connect).not.toHaveBeenCalled();
});
