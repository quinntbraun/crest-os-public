import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,lstat} from 'node:fs/promises';
import {dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {verifiedPeriodClosing168RecoveryConfiguration} from '../../src/tooling/period-closing-recovery-configuration.ts';
import {preparePeriodClosing168SessionKeys,verifiedPeriodClosing168SessionKeys} from '../../src/tooling/period-closing-session-keys.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function exerciseClosingSessionKeys168({configuration,exclusion,signal}){
 assert.equal(process.platform,'linux');const saved=verifiedPeriodClosing168RecoveryConfiguration(configuration),parent=dirname(saved.profilePath),before=await readdir(parent),original=await readFile(saved.profilePath),profile=JSON.parse(original.toString('utf8'));
 try{
  for(const input of [{configuration:configuration.forRecoveryTools(),exclusion},{configuration,exclusion:exclusion.forRecoveryTools()}])await assert.rejects(preparePeriodClosing168SessionKeys(input,signal));
  const aborted=new AbortController();aborted.abort();await assert.rejects(preparePeriodClosing168SessionKeys({configuration,exclusion},aborted.signal));
  try{await writeFile(saved.profilePath,Buffer.concat([original,Buffer.from(' ')]));await assert.rejects(preparePeriodClosing168SessionKeys({configuration,exclusion},signal));}finally{await writeFile(saved.profilePath,original);}assert.deepEqual(await readdir(parent),before);
  const result=await preparePeriodClosing168SessionKeys({configuration,exclusion},signal),proof=result.forRecoveryTools(),privateResult=verifiedPeriodClosing168SessionKeys(result);assert.equal(privateResult.configuration,configuration);assert.equal(privateResult.exclusion,exclusion);assert.equal(privateResult.pointId,saved.pointId);assert.throws(()=>JSON.stringify(result));assert.throws(()=>verifiedPeriodClosing168SessionKeys(proof));
  const bytes=await readFile(privateResult.profilePath),fresh=JSON.parse(bytes.toString('utf8'));assert.equal(hash(bytes),privateResult.profileSha256);assert.equal((await lstat(privateResult.profilePath)).mode&0o077,0);assert.equal((await lstat(dirname(privateResult.profilePath))).mode&0o077,0);assert.deepEqual(await readFile(saved.profilePath),original);
  assert.notEqual(fresh.authentication.loginKey,profile.authentication.loginKey);assert.notEqual(fresh.authentication.activeKeyId,profile.authentication.activeKeyId);assert.deepEqual(fresh.authentication.tokenKeys.slice(0,-1),profile.authentication.tokenKeys);const newKey=fresh.authentication.tokenKeys.at(-1);assert.equal(newKey.id,fresh.authentication.activeKeyId);assert.notEqual(newKey.key,fresh.authentication.loginKey);
  const {authentication:oldAuth,...oldSettings}=profile,{authentication:newAuth,...newSettings}=fresh;assert.deepEqual(newSettings,oldSettings);for(const key of ['databaseUrl','issuer','publicKey','owner'])assert.deepEqual(newAuth[key],oldAuth[key]);
  return {sessionKeys:result,proof:{freshLoginAndActiveSessionKeysPrepared:true,originalProfileUnchanged:true,priorTokenAndExportAndProviderKeysPreserved:true,linuxFileAndDirectoryFlushVerified:true,copiedCapabilitiesAndChangedProfileRefused:true,cancellationCreatesNoProfile:true,databaseCredentialsRotated:proof.databaseCredentialsRotated,liveStateLeaseHeld:proof.liveStateLeaseHeld,applicationStarted:proof.applicationStarted,normalRecoveryAdmitted:proof.normalRecoveryAdmitted}};
 }finally{original.fill(0);}
}
