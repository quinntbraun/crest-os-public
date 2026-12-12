import {createHash} from 'node:crypto';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
export const fixtureReleaseHash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
export function releaseCandidate176Fixture(){
 const source=Buffer.from('fictional source tar; not an application'),image=Buffer.from('fictional image tar; not executable'),sha='b'.repeat(64);const registry:string=resolutionReference176SourceProfile.migrationRegistrySha256;
 const manifest={formatVersion:2,sourceCommit:'b'.repeat(40),workingTreeDirty:false,nodeVersion:'24.22.0',packageManager:'npm@11.19.1',lockfileSha256:sha,migrationRegistrySha256:registry,canonicalMaintenanceSha256:sha,toolchainSha256:sha,compatibility:{schemaVersion:1,appVersion:'0.1.0',databaseMajor:17,schemaMinimum:0,schemaMaximum:176,reportVersion:0,commandVersion:1,productionActivation:'blocked'},containerImageId:'sha256:'+sha,buildIdentity:{schemaVersion:1,appReleaseId:sha.slice(0,40),sourceContentSha256:sha,migrationRegistrySha256:registry,sourceSchemaVersion:176},distributionDigest:'sha256:'+fixtureReleaseHash(image),imageArchive:{file:'crest-os-image.tar',byteSize:image.length,sha256:fixtureReleaseHash(image)},sourceArchive:{file:'crest-os-source.tar',byteSize:source.length,sha256:fixtureReleaseHash(source)},productionActivation:'blocked'};
 return{manifest,files:{'build-manifest.json':Buffer.from(JSON.stringify(manifest)),'crest-os-source.tar':source,'crest-os-image.tar':image,'synthetic.log':Buffer.from('fictional check passed\n')}};
}
