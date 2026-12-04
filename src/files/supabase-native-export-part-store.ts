import 'server-only';
import {createEncryptedExportPartStoreFromTransport} from './encrypted-export-part-store.ts';
import {createSupabaseNativeExportTransport} from './supabase-native-export-transport.ts';
import {ExportObjectError} from './export-part-intent.ts';

// Trusted per-session composition only. The authorization callback must enforce
// current Crest session, actor, business and job admission before handing off a
// provider token. This mechanism cannot enable a production capability.
export async function createSupabaseNativeEncryptedExportPartStore(config:Parameters<typeof createSupabaseNativeExportTransport>[0],authorize:Parameters<typeof createSupabaseNativeExportTransport>[1],activeKeyId:string,keys:ReadonlyArray<Readonly<{id:string;key:Uint8Array}>>,timeoutMs=60000,fetcher:typeof fetch=fetch){
 const transport=createSupabaseNativeExportTransport(config,authorize,fetcher,timeoutMs);
 try{
  const store=await createEncryptedExportPartStoreFromTransport({
   async verifyRetryPolicy(signal){if(signal.aborted)throw new ExportObjectError();},
   write:transport.write,read:transport.read
  },activeKeyId,keys,timeoutMs);
  return Object.freeze({store,close:()=>transport.close()});
 }catch(error){transport.close();throw error;}
}
