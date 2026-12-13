import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {randomBytes} from 'node:crypto';
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';
import {freshRecoverySessionKeyProfile} from '../../src/tooling/recovery-session-key-profile.ts';
it('prepares new login and active token keys while retaining all prior decryption keys and other settings',()=>{
 const original=recoveryConfigurationFixture(),before=JSON.parse(original.profileSource),after=JSON.parse(freshRecoverySessionKeyProfile(original.profileSource));
 expect(after.authentication.loginKey).not.toBe(before.authentication.loginKey);expect(after.authentication.activeKeyId).not.toBe(before.authentication.activeKeyId);expect(after.authentication.tokenKeys.slice(0,-1)).toEqual(before.authentication.tokenKeys);const active=after.authentication.tokenKeys.at(-1);expect(active.id).toBe(after.authentication.activeKeyId);expect(active.key).not.toBe(after.authentication.loginKey);expect(Buffer.from(active.key,'base64url')).toHaveLength(32);
 const {authentication:oldAuth,...oldSettings}=before,{authentication:newAuth,...newSettings}=after;expect(newSettings).toEqual(oldSettings);for(const key of ['databaseUrl','issuer','publicKey','owner'])expect(newAuth[key]).toEqual(oldAuth[key]);
});
it('refuses a full retained keyring rather than dropping a historical key',()=>{
 const value=JSON.parse(recoveryConfigurationFixture().profileSource);while(value.authentication.tokenKeys.length<8)value.authentication.tokenKeys.push({id:'retained-'+value.authentication.tokenKeys.length,key:randomBytes(32).toString('base64url')});expect(()=>freshRecoverySessionKeyProfile(JSON.stringify(value))).toThrow('RECOVERY_SESSION_KEY_RETENTION_REVIEW_REQUIRED');
});
it('creates distinct preparations and still refuses invalid production profiles',()=>{
 const source=recoveryConfigurationFixture().profileSource;expect(freshRecoverySessionKeyProfile(source)).not.toBe(freshRecoverySessionKeyProfile(source));expect(()=>freshRecoverySessionKeyProfile('{}')).toThrow();
});
