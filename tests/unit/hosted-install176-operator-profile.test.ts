import {resolve} from 'node:path';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseHostedInstall176OperatorProfile} from '../../src/tooling/hosted-install176-operator-profile.ts';

function fixture(){return{schemaVersion:1,release:{sourceCommit:'a'.repeat(40),testedCommit:'b'.repeat(40),mainRun:1,recoveryRun:2,expenseRun:3,commercialRun:4,artifactId:5,artifactPath:resolve('.local/fictional-candidate.zip'),sourceWorkspace:resolve('.'),outputRoot:resolve('.local')},target:{projectId:'a'.repeat(20),connectionString:'postgresql://postgres.'+'a'.repeat(20)+':'+encodeURIComponent('fictional password / only')+'@aws-0-us-east-2.pooler.supabase.com:5432/postgres',rootCertificate:resolve('.local/fictional-ca.pem'),targetSha256:'c'.repeat(64)},backup:{region:'us-east-005',bucket:'fictional-installer176',writerAccessKeyId:'fictional-writer-key-only',writerSecretAccessKey:'fictional-writer-secret-only',readerAccessKeyId:'fictional-reader-key-only',readerSecretAccessKey:'fictional-reader-secret-only',recipient:'age1'+'a'.repeat(58),retainUntil:'2027-01-12T00:00:00.000Z',ageExecutable:resolve('.local/fictional-age')}};}
it('retains the project, explicit target identity, exact release and separate B2 identities without serializing secrets',()=>{
 const f=fixture(),capsule=parseHostedInstall176OperatorProfile(JSON.stringify(f)),profile=capsule.forOperator();
 expect(profile.release.runs).toEqual({main:1,recovery:2,expense:3,commercial:4});expect(profile.target).toEqual(f.target);
 expect(profile.backup.writer.accessKeyId).toBe(f.backup.writerAccessKeyId);expect(profile.backup.reader.accessKeyId).toBe(f.backup.readerAccessKeyId);
 for(const value of [profile,profile.release,profile.target,profile.backup,profile.backup.writer,profile.backup.reader])expect(Object.isFrozen(value)).toBe(true);
 expect(()=>JSON.stringify(capsule)).toThrow('HOSTED_INSTALL176_OPERATOR_PROFILE_REQUIRED');
});
it.each(['version','extra-root','extra-release','extra-target','extra-backup','wrong-project','wrong-user','external-host','direct-host','wrong-port','wrong-database','query','fragment','missing-password','bad-sha','same-keys','bad-recipient','bad-region','relative-ca','relative-age','relative-artifact','unc-source','fractional-run','string-run','bad-date','control-key'])('refuses %s without disclosing private input',kind=>{
 const f=fixture();
 if(kind==='version')f.schemaVersion=2;
 if(kind==='extra-root')Object.assign(f,{override:true});
 if(kind==='extra-release')Object.assign(f.release,{productionActivation:'ready'});
 if(kind==='extra-target')Object.assign(f.target,{sslmode:'disable'});
 if(kind==='extra-backup')Object.assign(f.backup,{endpoint:'https://example.invalid'});
 if(kind==='wrong-project')f.target.projectId='b'.repeat(20);
 if(kind==='wrong-user')f.target.connectionString=f.target.connectionString.replace('postgres.','service_role.');
 if(kind==='external-host')f.target.connectionString=f.target.connectionString.replace('pooler.supabase.com','example.invalid');
 if(kind==='direct-host')f.target.connectionString=f.target.connectionString.replace('aws-0-us-east-2.pooler.supabase.com','db.'+f.target.projectId+'.supabase.co');
 if(kind==='wrong-port')f.target.connectionString=f.target.connectionString.replace(':5432/',':6543/');
 if(kind==='wrong-database')f.target.connectionString=f.target.connectionString.replace('/postgres','/other');
 if(kind==='query')f.target.connectionString+='?sslmode=disable';
 if(kind==='fragment')f.target.connectionString+='#private';
 if(kind==='missing-password')f.target.connectionString='postgresql://postgres.'+f.target.projectId+'@aws-0-us-east-2.pooler.supabase.com:5432/postgres';
 if(kind==='bad-sha')f.target.targetSha256='not-a-hash';
 if(kind==='same-keys')f.backup.readerAccessKeyId=f.backup.writerAccessKeyId;
 if(kind==='bad-recipient')f.backup.recipient='private-key';
 if(kind==='bad-region')f.backup.region='https://example.invalid';
 if(kind==='relative-ca')f.target.rootCertificate='relative-ca.pem';
 if(kind==='relative-age')f.backup.ageExecutable='age';
 if(kind==='relative-artifact')f.release.artifactPath='candidate.zip';
 if(kind==='unc-source')f.release.sourceWorkspace='\\\\unowned.invalid\\share\\source';
 if(kind==='fractional-run')f.release.mainRun=1.5;
 if(kind==='string-run')Object.assign(f.release,{mainRun:'1'});
 if(kind==='bad-date')f.backup.retainUntil='tomorrow';
 if(kind==='control-key')f.backup.writerSecretAccessKey+='\n';
 expect(()=>parseHostedInstall176OperatorProfile(JSON.stringify(f))).toThrow(/^HOSTED_INSTALL176_OPERATOR_PROFILE_REQUIRED$/);
});
it.each(['duplicate','oversized','invalid-json','nul'])('refuses %s at the private JSON boundary',kind=>{
 let input=JSON.stringify(fixture());if(kind==='duplicate')input=input.replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1');if(kind==='oversized')input+=' '.repeat(65536);if(kind==='invalid-json')input='{PRIVATE SENTINEL';if(kind==='nul')input+='\0';
 expect(()=>parseHostedInstall176OperatorProfile(input)).toThrow(/^HOSTED_INSTALL176_OPERATOR_PROFILE_REQUIRED$/);
});
