import {expect,it} from 'vitest';
import {recoveryDatabaseLoginSupported} from '../../src/tooling/recovery-database-login.ts';
const ref='abcdefghijklmnopqrst',host='aws-0-us-east-2.pooler.supabase.com';
const connection=(user:string,hostname=host,port=5432)=>new URL('postgresql://'+encodeURIComponent(user)+':fictional-password@'+hostname+':'+port+'/postgres');
it('keeps ordinary PostgreSQL login names compatible',()=>{
 for(const user of ['crest_backup_fixture','postgres','a'.repeat(63)])expect(recoveryDatabaseLoginSupported(connection(user,'database.example.test'))).toBe(true);
});
it('admits the documented qualified username only on a shared session pooler',()=>{
 for(const hostname of [host,'aws-1-ap-southeast-2.pooler.supabase.com']){
  for(const user of ['crest_backup_fixture.'+ref,'a'.repeat(63)+'.'+ref])expect(recoveryDatabaseLoginSupported(connection(user,hostname))).toBe(true);
 }
});
it('refuses routing suffixes on transaction poolers, arbitrary hosts and lookalike domains',()=>{
 for(const [hostname,port]of [[host,6543],[host,5433],['database.example.test',5432],['127.0.0.1',5432],['aws-0-us-east-2.pooler.supabase.com.example.test',5432],['db.'+ref+'.supabase.co',5432],['aws-us-east-2.pooler.supabase.com',5432]] as const)expect(recoveryDatabaseLoginSupported(connection('crest_backup_fixture.'+ref,hostname,port))).toBe(false);
});
it('refuses malformed role or project names instead of treating arbitrary dotted identifiers as routing',()=>{
 for(const user of ['role.other.'+ref,'role.'+ref.slice(1),'role.'+ref+'u','role.'+ref.toUpperCase(),'.'+ref,'a'.repeat(64)+'.'+ref,'role-name.'+ref,'role\n.'+ref,'role\0.'+ref])expect(recoveryDatabaseLoginSupported(connection(user))).toBe(false);
 const malformed=connection('ordinary');malformed.username='%zz';expect(recoveryDatabaseLoginSupported(malformed)).toBe(false);
});
