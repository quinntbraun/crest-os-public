import 'server-only';
import {createExportPartCodec} from '../security/export-part-crypto.ts';
import {customerUuid} from '../customer/customer-contract.ts';
import {createSupabaseNativeExportTransport} from '../files/supabase-native-export-transport.ts';
import {createEncryptedExportPartStoreWithCodec} from '../files/encrypted-export-part-store.ts';
import {ExportObjectError} from '../files/export-part-intent.ts';

type Sessions=Readonly<{privateExportStorageAccess(credential:string,signal:AbortSignal):Promise<Readonly<{
 evidenceForServer():Readonly<{actorId:string;provider:Readonly<{issuer:string}>}>;
 takeTokenForStorageRequest():string;
}>>}>;
type Configuration=Parameters<typeof createSupabaseNativeExportTransport>[0];

// Server composition only, after the existing job/download grant. This supplies
// no grant itself; production storage policies must also fence live Crest access.
export async function createSessionSourceExportStore(config:Configuration,sessions:Sessions,activeKeyId:string,keys:ReadonlyArray<Readonly<{id:string;key:Uint8Array}>>,fetcher:typeof fetch=fetch){
 if(typeof sessions?.privateExportStorageAccess!=='function')throw new ExportObjectError();
 // Validate the fixed endpoint/configuration before importing encryption keys.
 const configuration=Object.freeze({...config});
 const probe=createSupabaseNativeExportTransport(configuration,async()=>{throw new ExportObjectError();},fetcher);probe.close();
 const issuer=`https://${configuration.projectRef}.supabase.co/auth/v1`,codec=await createExportPartCodec(activeKeyId,keys);
 const owned=new Set<()=>void>();let stopped=false;
 const directory=Object.freeze({
  forSession(credential:string,expectedActorId:string){
   if(stopped||typeof credential!=='string'||!credential||!customerUuid(expectedActorId))throw new ExportObjectError();
   let current:string|undefined=credential;
   const transport=createSupabaseNativeExportTransport(configuration,async signal=>{
    if(stopped||!current||signal.aborted)throw new ExportObjectError();
    const access=await sessions.privateExportStorageAccess(current,signal),evidence=access.evidenceForServer();
    if(stopped||!current||signal.aborted||evidence.actorId!==expectedActorId||evidence.provider.issuer!==issuer)throw new ExportObjectError();
    return access.takeTokenForStorageRequest();
   },fetcher);
   const close=()=>{current=undefined;transport.close();owned.delete(close);};owned.add(close);
   const store=createEncryptedExportPartStoreWithCodec({
    async verifyRetryPolicy(signal){if(stopped||!current||signal.aborted)throw new ExportObjectError();},
    read:transport.read,write:transport.write
   },codec);
   return Object.freeze({store,close,toJSON():never{throw new ExportObjectError();}});
  },
  async readVerifiedForSession(credential:string,currentActorId:string,...args:Parameters<ReturnType<typeof createEncryptedExportPartStoreWithCodec>['readVerified']>){
   const scoped=directory.forSession(credential,currentActorId);
   try{return await scoped.store.readVerified(...args);}finally{scoped.close();}
  },
  close(){stopped=true;for(const close of owned)close();},
  toJSON():never{throw new ExportObjectError();}
 });
 return directory;
}
