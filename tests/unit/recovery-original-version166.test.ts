import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('../../src/tooling/recovery-backup-lease',()=>({isLiveRecoveryBackupSnapshot:()=>true}));
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory';
import type {RecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease';
function snapshot(count:number,version:string,name:string){const calls:string[]=[];return {calls,value:{id:'synthetic',query:async(sql:string)=>{calls.push(sql);return {rows:sql.includes('count(*)::integer AS count FROM supabase_migrations')?[{count}]:sql.includes('SELECT version,name FROM supabase_migrations')?[{version,name}]:sql.includes(' AS orphan')?[{orphan:false}]:[],command:'SELECT',rowCount:0,oid:0,fields:[]};}} as unknown as RecoveryBackupSnapshot};}
it('selects exact166 originals metadata while retaining exact165 support',async()=>{
 for(const [count,version,name]of [[166,'20270526185000','owner_custody_interval_history'],[165,'20270525185000','owner_custody_interval_reviews']] as const){const input=snapshot(count,version,name),result=await captureRecoveryOriginalInventory(input.value,new AbortController().signal);expect(result.forRecoveryTools().objects).toEqual([]);expect(input.calls.some(sql=>sql.includes('crest_opening_document_originals'))).toBe(true);}
});
it('refuses older/future or relabeled metadata before reading any originals',async()=>{
 for(const [count,version,name]of [[166,'20270525185000','owner_custody_interval_reviews'],[166,'20270526185000','owner_custody_interval_reviews'],[165,'20270526185000','owner_custody_interval_history'],[167,'20270526185000','owner_custody_interval_history']] as const){const input=snapshot(count,version,name);await expect(captureRecoveryOriginalInventory(input.value,new AbortController().signal)).rejects.toThrow('RECOVERY_ORIGINAL_INVENTORY_REVIEW_REQUIRED');expect(input.calls.some(sql=>sql.startsWith('DECLARE'))).toBe(false);}
});
