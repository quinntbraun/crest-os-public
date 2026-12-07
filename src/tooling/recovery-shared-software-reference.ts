// Only software may cross point boundaries. Business data and originals retain
// their existing same-point readers and offline age-key boundary.
import {createHash,createPublicKey,KeyObject,sign,verify} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {parseRecoveryJson} from './recovery-json.ts';
import {readRecoveryReleaseManifest} from './recovery-release-distribution.ts';
import {readRecoveryFileWorkerManifest} from './recovery-file-worker-distribution.ts';
import type {RecoveryVaultArtifact} from './recovery-vault.ts';
import {recoverySourceProfileMatches} from './recovery-source-profile.ts';

type Release=ReturnType<typeof readRecoveryReleaseManifest>['release'];
export type SharedSoftwareScope=Readonly<{businessId:string;referenceDirectoryId:string;recipientSha256:string;buildManifestSha256:string;workerManifestSha256:string;signingKeySha256:string;softwareId:string;release:Release}>;
type Distribution=Readonly<{profile:'crest.verified-release-distribution.v1';pointId:string;release:Release;manifest:RecoveryVaultArtifact;manifestPlaintext:Readonly<{byteSize:number;sha256:string}>;configurationIncluded:false;offlineKeyCustodyVerified:false;applicationLoaded:false;completeBackup:false}>;
export type SharedSoftwareRecord=Readonly<{profile:'crest.signed-software-bundle.v1';scope:SharedSoftwareScope;originPointId:string;distribution:Distribution;artifacts:readonly RecoveryVaultArtifact[];signature:string}>;
export type SharedSoftwareReference=Readonly<{profile:'crest.shared-release-reference.v1';pointId:string;release:Release;software:SharedSoftwareRecord;completeBackup:false}>;
export class RecoverySharedSoftwareError extends Error{constructor(){super('RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED');this.name='RecoverySharedSoftwareError';}}
const scopes=new WeakSet<object>();
function require(value:unknown):asserts value{if(!value)throw new RecoverySharedSoftwareError();}
function exact(value:unknown,fields:readonly string[]):asserts value is Record<string,unknown>{require(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===[...fields].sort().join(','));}
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const hash=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
function instant(value:unknown):asserts value is string{require(typeof value==='string'&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value);}
function publicKey(key:KeyObject){require(key instanceof KeyObject&&key.asymmetricKeyType==='ed25519'&&['public','private'].includes(key.type));return key.type==='public'?key:createPublicKey(key);}
export function sharedSoftwareSigningKeySha256(key:KeyObject){return hash(publicKey(key).export({type:'spki',format:'der'}));}
export function recoverySharedSoftwareScope(input:Readonly<{businessId:string;referenceDirectoryId:string;recipient:string;buildManifest:unknown;workerManifest:unknown}>,key:KeyObject):SharedSoftwareScope{
 require(uuid(input.businessId)&&uuid(input.referenceDirectoryId)&&/^age1[a-z0-9]{58}$/.test(input.recipient));
 const build=readRecoveryReleaseManifest(input.buildManifest),worker=readRecoveryFileWorkerManifest(input.workerManifest,build);
 const {release:_release,...manifest}=build;void _release;
 const {release:_workerRelease,...workerManifest}=worker;void _workerRelease;
 const identity={businessId:input.businessId,referenceDirectoryId:input.referenceDirectoryId,recipientSha256:hash(input.recipient),buildManifestSha256:hash(JSON.stringify(manifest)),workerManifestSha256:hash(JSON.stringify(workerManifest)),signingKeySha256:sharedSoftwareSigningKeySha256(key)};
 const scope=Object.freeze({...identity,softwareId:hash(JSON.stringify(identity)),release:build.release});scopes.add(scope);return scope;
}
export function recoverySharedSoftwareRestoreScope(value:unknown,expected:Readonly<{businessId:string;referenceDirectoryId:string;recipient:string;appReleaseId:string;migrationRegistrySha256:string;sourceSchemaVersion:number}>,key:KeyObject):SharedSoftwareScope{
 exact(value,['businessId','referenceDirectoryId','recipientSha256','buildManifestSha256','workerManifestSha256','signingKeySha256','softwareId','release']);
 require(key.type==='public'&&uuid(expected.businessId)&&uuid(expected.referenceDirectoryId)&&/^age1[a-z0-9]{58}$/.test(expected.recipient)&&value.businessId===expected.businessId&&value.referenceDirectoryId===expected.referenceDirectoryId&&value.recipientSha256===hash(expected.recipient)&&value.signingKeySha256===sharedSoftwareSigningKeySha256(key));
 const r=value.release;exact(r,['sourceCommit','appReleaseId','migrationRegistrySha256','sourceSchemaVersion','containerImageId']);
 require(typeof r.sourceCommit==='string'&&/^[a-f0-9]{40}$/.test(r.sourceCommit)&&r.appReleaseId===expected.appReleaseId&&r.migrationRegistrySha256===expected.migrationRegistrySha256&&r.sourceSchemaVersion===expected.sourceSchemaVersion&&recoverySourceProfileMatches(expected.sourceSchemaVersion,expected.migrationRegistrySha256)&&typeof r.containerImageId==='string'&&/^sha256:[a-f0-9]{64}$/.test(r.containerImageId)&&sha(value.buildManifestSha256)&&sha(value.workerManifestSha256));
 const identity={businessId:expected.businessId,referenceDirectoryId:expected.referenceDirectoryId,recipientSha256:hash(expected.recipient),buildManifestSha256:value.buildManifestSha256,workerManifestSha256:value.workerManifestSha256,signingKeySha256:sharedSoftwareSigningKeySha256(key)};
 require(value.softwareId===hash(JSON.stringify(identity)));const scope=Object.freeze({...identity,softwareId:value.softwareId,release:Object.freeze({...r}) as Release});scopes.add(scope);return scope;
}
function artifact(value:unknown,pointId:string):RecoveryVaultArtifact{
 exact(value,['key','versionId','byteSize','sha256','retainUntil']);
 require(typeof value.key==='string'&&new RegExp('^recovery/'+pointId+'/artifacts/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\\.age$').test(value.key)&&typeof value.versionId==='string'&&value.versionId.length>0&&value.versionId.length<=1024&&value.versionId!=='null'&&!/[\s\p{Cc}]/u.test(value.versionId)&&Number.isSafeInteger(value.byteSize)&&Number(value.byteSize)>=21&&Number(value.byteSize)<=1073741824&&sha(value.sha256));instant(value.retainUntil);
 return Object.freeze({key:value.key,versionId:value.versionId,byteSize:Number(value.byteSize),sha256:value.sha256,retainUntil:value.retainUntil});
}
function payload(value:unknown,scope:SharedSoftwareScope){
 require(scopes.has(scope));
 exact(value,['profile','scope','originPointId','distribution','artifacts']);require(value.profile==='crest.software-bundle-payload.v1'&&isDeepStrictEqual(value.scope,scope)&&uuid(value.originPointId));
 const d=value.distribution;exact(d,['profile','pointId','release','manifest','manifestPlaintext','configurationIncluded','offlineKeyCustodyVerified','applicationLoaded','completeBackup']);
 require(d.profile==='crest.verified-release-distribution.v1'&&d.pointId===value.originPointId&&isDeepStrictEqual(d.release,scope.release)&&d.configurationIncluded===false&&d.offlineKeyCustodyVerified===false&&d.applicationLoaded===false&&d.completeBackup===false);
 const plain=d.manifestPlaintext;exact(plain,['byteSize','sha256']);require(Number.isSafeInteger(plain.byteSize)&&Number(plain.byteSize)>0&&Number(plain.byteSize)<=1048576&&sha(plain.sha256));
 const originPointId=value.originPointId,manifest=artifact(d.manifest,originPointId);require(Array.isArray(value.artifacts)&&value.artifacts.length>=5&&value.artifacts.length<=513);
 const artifacts=value.artifacts.map(item=>artifact(item,originPointId)).sort((a,b)=>a.key.localeCompare(b.key)),seen=new Set(artifacts.map(item=>item.key));require(seen.size===artifacts.length&&artifacts.some(item=>isDeepStrictEqual(item,manifest)));
 const distribution:Distribution=Object.freeze({profile:d.profile,pointId:d.pointId as string,release:scope.release,manifest,manifestPlaintext:Object.freeze({byteSize:Number(plain.byteSize),sha256:plain.sha256}),configurationIncluded:false,offlineKeyCustodyVerified:false,applicationLoaded:false,completeBackup:false});
 return Object.freeze({profile:'crest.software-bundle-payload.v1' as const,scope,originPointId:value.originPointId,distribution,artifacts:Object.freeze(artifacts)});
}
const signingBytes=(value:ReturnType<typeof payload>)=>Buffer.from('crest.shared-software.signature.v1\0'+JSON.stringify(value));
export function signRecoverySharedSoftware(input:Readonly<{scope:SharedSoftwareScope;originPointId:string;distribution:Distribution;artifacts:readonly RecoveryVaultArtifact[]}>,key:KeyObject):SharedSoftwareRecord{
 require(key instanceof KeyObject&&key.type==='private'&&sharedSoftwareSigningKeySha256(key)===input.scope.signingKeySha256);
 const checked=payload({profile:'crest.software-bundle-payload.v1',...input},input.scope),signature=sign(null,signingBytes(checked),key).toString('base64');
 return Object.freeze({profile:'crest.signed-software-bundle.v1',scope:checked.scope,originPointId:checked.originPointId,distribution:checked.distribution,artifacts:checked.artifacts,signature});
}
export function readRecoverySharedSoftware(value:unknown,scope:SharedSoftwareScope,key:KeyObject):SharedSoftwareRecord{
 try{
  exact(value,['profile','scope','originPointId','distribution','artifacts','signature']);require(value.profile==='crest.signed-software-bundle.v1'&&scope.signingKeySha256===sharedSoftwareSigningKeySha256(key)&&typeof value.signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(value.signature));
  const checked=payload({profile:'crest.software-bundle-payload.v1',scope:value.scope,originPointId:value.originPointId,distribution:value.distribution,artifacts:value.artifacts},scope),signature=Buffer.from(value.signature,'base64');
  require(signature.length===64&&signature.toString('base64')===value.signature&&verify(null,signingBytes(checked),publicKey(key),signature));
  return Object.freeze({profile:value.profile,scope:checked.scope,originPointId:checked.originPointId,distribution:checked.distribution,artifacts:checked.artifacts,signature:value.signature});
 }catch{throw new RecoverySharedSoftwareError();}
}
export function parseRecoverySharedSoftware(source:string,scope:SharedSoftwareScope,key:KeyObject){return readRecoverySharedSoftware(parseRecoveryJson(source,1048576),scope,key);}
export function recoverySharedSoftwareReference(pointId:string,record:SharedSoftwareRecord):SharedSoftwareReference{
 require(uuid(pointId));return Object.freeze({profile:'crest.shared-release-reference.v1',pointId,release:record.scope.release,software:record,completeBackup:false});
}
