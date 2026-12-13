import {expect,it,vi} from 'vitest';
import {parseMoneyChannel} from '../../src/bookkeeping/finance-money-channel-contract';
import {readDatedMoneyChannel} from '../../src/client/dated-money-channel';
import {fixture} from '../support/unclassified-money-fixture';
const original=()=>{const f=fixture();return parseMoneyChannel(f.context.channel.channel,f.input.businessId);};
it('uses the exact effective version instead of today’s newer account details',async()=>{
 const base=original(),rows=[{...base,version:'3',effectiveFrom:'2026-03-01'},{...base,version:'2',effectiveFrom:'2026-02-01',active:false},base],read=vi.fn(async()=>({rows,hasMore:false}));
 expect((await readDatedMoneyChannel(base.channelId,'2026-01-15',read)).version).toBe('1');
 expect((await readDatedMoneyChannel(base.channelId,'2026-02-15',read)).active).toBe(false);expect(read).toHaveBeenCalledWith(null);
});
it('continues older pages without accepting gaps, repeated dates or another account',async()=>{
 const base=original(),rows=Array.from({length:25},(_,index)=>({...base,version:String(26-index),effectiveFrom:'2026-02-'+String(28-index).padStart(2,'0')}));
 const read=vi.fn(async(before:string|null)=>before===null?{rows,hasMore:true}:{rows:[base],hasMore:false});
 expect((await readDatedMoneyChannel(base.channelId,'2026-01-15',read)).version).toBe('1');expect(read).toHaveBeenLastCalledWith('2');
 await expect(readDatedMoneyChannel(base.channelId,'2026-01-15',async()=>({rows:[{...base,channelId:'00000000-0000-4000-8000-999999999999'}],hasMore:false}))).rejects.toThrow();
 await expect(readDatedMoneyChannel(base.channelId,'2025-01-01',async()=>({rows:[base,base],hasMore:false}))).rejects.toThrow();
});
it('refuses dates before an account existed and propagates an unavailable history without retry',async()=>{
 const base=original();await expect(readDatedMoneyChannel(base.channelId,'2025-01-01',async()=>({rows:[base],hasMore:false}))).rejects.toThrow();
 const read=vi.fn(async()=>{throw Error('unavailable');});await expect(readDatedMoneyChannel(base.channelId,'2026-01-15',read)).rejects.toThrow('unavailable');expect(read).toHaveBeenCalledOnce();
});
