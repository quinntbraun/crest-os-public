import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {rehearseManagedBackup169Baseline} from '../support/managed-backup169-rehearsal.mjs';
import {compileResolutionReference176ManagedInstallScript} from '../../src/tooling/managed-install-script.ts';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {comparableManagedInstallScript} from '../support/managed-install-comparison.mjs';
const execute=promisify(execFile),hash=value=>createHash('sha256').update(value).digest('hex'),encode=value=>Buffer.from(JSON.stringify(value)+'\n');

// Explicitly fictional release identity: this exercises offline preparation,
// not CI acceptance or authority to execute a production installation.
function fictionalRelease(){
 const sha='b'.repeat(64),registry=resolutionReference176SourceProfile.migrationRegistrySha256;
 return{formatVersion:2,sourceCommit:'a'.repeat(40),workingTreeDirty:false,nodeVersion:'24.22.0',packageManager:'npm@11.19.1',lockfileSha256:sha,migrationRegistrySha256:registry,canonicalMaintenanceSha256:sha,toolchainSha256:sha,compatibility:{schemaVersion:1,appVersion:'0.1.0',databaseMajor:17,schemaMinimum:0,schemaMaximum:176,reportVersion:0,commandVersion:1,productionActivation:'blocked'},containerImageId:'sha256:'+sha,buildIdentity:{schemaVersion:1,appReleaseId:sha.slice(0,40),sourceContentSha256:sha,migrationRegistrySha256:registry,sourceSchemaVersion:176},distributionDigest:'sha256:'+sha,imageArchive:{file:'crest-os-image.tar',byteSize:100,sha256:sha},sourceArchive:{file:'crest-os-source.tar',byteSize:100,sha256:sha},productionActivation:'blocked'};
}
test('offline176 preparation compiles real archives and preserves full atomic installation and rollback',{timeout:360000},async()=>{
 let prepared=false;
 const result=await rehearseManagedBackup169Baseline({atomic:true,resolutionReference176:true,async prepare176(compilerInput,source){
  assert.equal(source.emptyBusinessCount,0);
  const release=fictionalRelease(),releaseBytes=encode(release),{roles,namespaces,temporaryCreates,extensionUsers}=compilerInput;
  const baseline={profile:'crest.managed-install-baseline176.v1',sourceCommit:release.sourceCommit,sourceContentSha256:release.buildIdentity.sourceContentSha256,releaseManifestSha256:hash(releaseBytes),migrationRegistrySha256:resolutionReference176SourceProfile.migrationRegistrySha256,emptyBusinessCount:source.emptyBusinessCount,applicationArchive:{byteSize:source.application.length,sha256:hash(source.application)},historyArchive:{byteSize:source.history.length,sha256:hash(source.history)},metadata:{roles,namespaces,temporaryCreates,extensionUsers}},baselineBytes=encode(baseline);
  const files={release:join(source.directory,'preparation-release.json'),baseline:join(source.directory,'preparation-baseline.json'),application:join(source.directory,'preparation-application.dump'),history:join(source.directory,'preparation-history.dump')};
  for(const[path,bytes]of [[files.release,releaseBytes],[files.baseline,baselineBytes],[files.application,source.application],[files.history,source.history]])await writeFile(path,bytes,{flag:'wx',mode:0o600});
  const args=['--release-manifest',files.release,'--release-sha256',hash(releaseBytes),'--baseline-manifest',files.baseline,'--baseline-sha256',hash(baselineBytes),'--application-archive',files.application,'--history-archive',files.history,'--database',compilerInput.database,'--output-root',source.directory];
  const bad=Buffer.from(source.application);bad[10]^=1;const badPath=join(source.directory,'preparation-tampered.dump');await writeFile(badPath,bad,{flag:'wx',mode:0o600});
  const badArgs=[...args];badArgs[badArgs.indexOf('--application-archive')+1]=badPath;
  await assert.rejects(execute(process.execPath,['--conditions=react-server','scripts/prepare-hosted-install176.mjs',...badArgs],{windowsHide:true,timeout:30000,maxBuffer:1048576}),error=>error.stderr.trim()==='MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');
  const command=await execute(process.execPath,['--conditions=react-server','scripts/prepare-hosted-install176.mjs',...args],{windowsHide:true,timeout:120000,maxBuffer:1048576});assert.equal(command.stderr,'');
  const receipt=JSON.parse(command.stdout),script=await readFile(join(receipt.directory,'prepared-install.sql'),'utf8'),disk=JSON.parse(await readFile(join(receipt.directory,'preparation.json'),'utf8'));
  assert.equal(disk.scriptSha256,receipt.scriptSha256);assert.equal(hash(Buffer.from(script)),receipt.scriptSha256);assert.equal(receipt.releaseManifestSha256,hash(releaseBytes));assert.equal(receipt.baselineManifestSha256,hash(baselineBytes));assert.equal(receipt.productionReady,false);assert.equal(receipt.releaseAccepted,false);assert.equal(receipt.executionAuthorized,false);
  assert.equal(receipt.emptyData.bootstrapRows,14);assert.equal(receipt.emptyData.ownerRows,0);assert.equal(receipt.emptyData.securityEventRows,6);assert.equal(receipt.emptyData.businessRows,0);
  const previous=compileResolutionReference176ManagedInstallScript(compilerInput);
  assert.equal(comparableManagedInstallScript(script,receipt.installerRole),comparableManagedInstallScript(previous.script,previous.installerRole));
  prepared=true;return{script,sha256:receipt.scriptSha256,installerRole:receipt.installerRole,productionReady:false};
 }});
 assert(prepared);assert.equal(result.schemaVersion,176);assert.equal(result.routines,2100);assert.equal(result.schemaObjects,20813);
 for(const key of ['originalMigrationBytesUnchanged','pinnedCliCreatedSourceHistory','restoredHistoryExact','globalDefaultPrivilegesExact','namespaceOwnersAndGrantsExact','restrictedBackupReaderProven','wholeDatabaseReadProven','applicationTableInventoryExact','providerAuthFixturePreserved','providerMfaFixturePreserved','verifiedLedgerOwnerMapping','providerAuthBridgeProven','atomicInstallationProven','lateFailureRollsBackRolesSchemaHistoryAndPolicy'])assert.equal(result[key],true,key);
 assert.equal(result.closedRoleMemberships,0);assert.equal(result.predefinedBackupReadMemberships,1);assert.equal(result.managedAdministratorSuperuser,false);assert.equal(result.hostedDatabaseChanged,false);assert.equal(result.productionReady,false);assert.equal(result.releaseAccepted,false);
});
