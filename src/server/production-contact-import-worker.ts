import 'server-only';
import compatibility from '../../release/compatibility.json' with {type:'json'};
import {createProductionCapabilities,productionContactImportCapabilities,productionReleaseAccepted} from '../security/production-capabilities.ts';
import {createLegacyContactImportDispatcher} from '../security/session-database.ts';
import {parseEvidenceJson} from '../security/provider-evidence-json.ts';
import {readConfigurationFile} from './production-configuration.ts';

function require(value:unknown):asserts value{if(!value)throw Error('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');}
type Configuration=Readonly<{businessId:string;connectionString:string}>;
class ContactImportWorkerProfile{
 #value:Configuration;
 constructor(value:Configuration){this.#value=Object.freeze(value);Object.freeze(this);}
 toJSON():never{throw Error('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');}
 open(){
  require(productionReleaseAccepted(compatibility));
  return createLegacyContactImportDispatcher({...this.#value,environment:'production',productionCapabilities:createProductionCapabilities(compatibility,this.#value.businessId,productionContactImportCapabilities)});
 }
}
export function parseProductionContactImportWorkerProfile(source:string){
 try{
  require(Buffer.byteLength(source,'utf8')<=65536);
  const parsed=parseEvidenceJson(source);require(parsed!==null&&typeof parsed==='object'&&!Array.isArray(parsed));
  const value=parsed as Record<string,unknown>,fields=['schemaVersion','businessId','connectionString'];
  require(Object.keys(value).length===fields.length&&fields.every(field=>Object.hasOwn(value,field))&&value.schemaVersion===1);
  require(typeof value.businessId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value.businessId));
  require(typeof value.connectionString==='string'&&value.connectionString.length<=4096&&!/\p{Cc}/u.test(value.connectionString));
  const database=new URL(value.connectionString);
  require(['postgres:','postgresql:'].includes(database.protocol)&&database.hostname&&database.username&&database.password&&database.pathname.length>1&&!database.search&&!database.hash);
  return new ContactImportWorkerProfile({businessId:value.businessId,connectionString:value.connectionString});
 }catch{throw Error('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');}
}
export async function readProductionContactImportWorkerProfile(path:string){
 try{return parseProductionContactImportWorkerProfile(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await readConfigurationFile(path,65536,true)));}
 catch{throw Error('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');}
}
