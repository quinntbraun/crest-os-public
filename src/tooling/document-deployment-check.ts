// Offline operator comparison only. Reports never authorize startup or writes.
import 'server-only';
import {X509Certificate} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {parseEvidenceJson} from '../security/provider-evidence-json.ts';
import {parseProductionProfile,readConfigurationFile} from '../server/production-configuration.ts';
import {validateOwnTlsCertificate} from '../server/tls-certificate.ts';
import {parseProductionReceiptWorkerProfile} from '../server/production-receipt-worker.ts';
import {parseProductionPhotoWorkerProfile} from '../server/production-photo-worker.ts';
import {parseProductionSupplierWorkerProfile} from '../server/production-supplier-worker.ts';
import {parseProductionOpeningDocumentWorkerProfile} from '../server/production-opening-document-worker.ts';

const families=[['receipt','receipts',parseProductionReceiptWorkerProfile],['custody-photo','photos',parseProductionPhotoWorkerProfile],['supplier-original','supplierOriginals',parseProductionSupplierWorkerProfile],['opening-document','openingDocuments',parseProductionOpeningDocumentWorkerProfile]] as const;
type Kind=typeof families[number][0];type Obj=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('DOCUMENT_DEPLOYMENT_LOCAL_CHECK_REQUIRED');}
function object(value:unknown):Obj{require(value&&typeof value==='object'&&!Array.isArray(value));return value as Obj;}
function string(value:unknown):string{require(typeof value==='string');return value;}
function database(value:unknown){const url=new URL(string(value));return [url.hostname.toLowerCase(),url.port||'5432',decodeURIComponent(url.pathname)];}
function keys(value:Obj){require(Array.isArray(value.tokenKeys));return value.tokenKeys.map(item=>{const row=object(item);return [string(row.id),string(row.key)] as const;}).sort(([a],[b])=>a<b?-1:a>b?1:0);}

export async function checkDocumentDeployment(input:Readonly<{applicationProfileFile:string;workerProfileFiles:Readonly<Partial<Record<Kind,string>>>}>,signal:AbortSignal){
 const material:Buffer[]=[];
 async function bytes(path:unknown,privateFile:boolean){signal.throwIfAborted();const value=await readConfigurationFile(string(path),65536,privateFile);material.push(value);signal.throwIfAborted();return value;}
 async function source(path:unknown){return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await bytes(path,true));}
 async function fingerprint(pair:Obj,hostname?:string){const key=await bytes(pair.keyFile,true),cert=await bytes(pair.certFile,false);validateOwnTlsCertificate({key,cert,...hostname?{hostname}:{}});return new X509Certificate(cert).fingerprint256.replaceAll(':','').toLowerCase();}
 try{
  require(input&&typeof input==='object');const applicationProfileFile=string(input.applicationProfileFile),supplied=Object.freeze({...object(input.workerProfileFiles)});require(Object.keys(supplied).every(key=>families.some(([kind])=>kind===key))&&Object.values(supplied).every(value=>typeof value==='string'));
  const appSource=await source(applicationProfileFile),app=parseProductionProfile(appSource),main=object(parseEvidenceJson(appSource)),identity=object(main.authentication);await app.checkLocalFiles();
  const origins=new Set<string>(),images=new Set<string>();let checked=0;
  for(const [kind,section,parseWorker]of families){
   signal.throwIfAborted();const enabled=Object.hasOwn(main,section);require(enabled===Object.hasOwn(supplied,kind));if(!enabled)continue;
   const workerSource=await source(supplied[kind]);parseWorker(workerSource);const wrapper=object(parseEvidenceJson(workerSource));
   const authSource=await source(wrapper.authenticationProfileFile),worker=parseProductionProfile(authSource),auth=object(parseEvidenceJson(authSource)),workerIdentity=object(auth.authentication);await worker.checkWorkerLocalFiles(kind);
   const target=object(main[section]),endpoint=object(target.worker),storage=object(target.storage),workerStorage=object(wrapper.storage);
   require(auth.businessId===main.businessId&&auth.origin===endpoint.origin&&!origins.has(string(auth.origin)));origins.add(string(auth.origin));
   require(isDeepStrictEqual(database(identity.databaseUrl),database(workerIdentity.databaseUrl)));
   require(identity.issuer===workerIdentity.issuer&&identity.publicKey===workerIdentity.publicKey&&isDeepStrictEqual(identity.owner,workerIdentity.owner)&&identity.loginKey===workerIdentity.loginKey&&identity.activeKeyId===workerIdentity.activeKeyId&&isDeepStrictEqual(keys(identity),keys(workerIdentity)));
   require(storage.accountId===workerStorage.accountId&&storage.bucket===workerStorage.bucket);
   require(endpoint.serverFingerprint===await fingerprint(object(auth.tls),new URL(string(auth.origin)).hostname)&&wrapper.clientFingerprint===await fingerprint(endpoint));
   // CA files must be readable, but trust-chain acceptance still requires the
   // genuine remote mTLS connection. Comparing pins cannot establish that.
   await bytes(wrapper.clientCAFile,false);
   if(kind!=='receipt')require(isDeepStrictEqual(database(wrapper.workerConnectionString),database(identity.databaseUrl))&&decodeURIComponent(new URL(string(wrapper.workerConnectionString)).username)!==decodeURIComponent(new URL(string(workerIdentity.databaseUrl)).username));
   images.add(string(wrapper.imageId));checked++;
  }
  require(checked>0&&images.size===1);signal.throwIfAborted();
  return Object.freeze({profile:'crest.document-deployment-local-check.v1' as const,workerProfilesChecked:checked,businessAndEndpointAndStorageMatched:true as const,sessionAndProviderSettingsMatched:true as const,reciprocalLeafPinsMatched:true as const,workerCapabilityProfilesChecked:true as const,sharedDecoderImageDeclared:true as const,imageReleaseVerified:false as const,peerConnectivityVerified:false as const,providerAccessVerified:false as const,storageAccessVerified:false as const,productionReady:false as const});
 }catch{throw Error('DOCUMENT_DEPLOYMENT_LOCAL_CHECK_REQUIRED');}
 finally{for(const value of material)value.fill(0);}
}
