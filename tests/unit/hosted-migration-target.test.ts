import {expect,it} from 'vitest';
import {readHostedMigrationTarget,reviewHostedMigrationObservation} from '../../src/tooling/hosted-migration-target';
const expected={projectId:'abcdefghijklmnopqrst',region:'us-east-2'};
const target={schemaVersion:1,projectId:expected.projectId,mode:'session',host:'aws-0-us-east-2.pooler.supabase.com',port:5432,database:'postgres',username:'postgres.'+expected.projectId,password:'fictional-password-only'};
const observation={serverVersion:170012,database:'postgres',currentUser:'postgres',superuser:false,createRole:true,clusterIdentityReadable:true,crestRelations:0,crestRoles:0,migrationRows:0,sessionLockHeld:true};
it('binds a session pooler to the exact selected project and validated TLS without serializing credentials',()=>{
 const accepted=readHostedMigrationTarget(target,expected),connection=accepted.forMigrationTools();
 expect(connection.ssl).toEqual({rejectUnauthorized:true,servername:target.host});expect(connection.user).toBe(target.username);
 expect(connection.password).toBe(target.password);expect(Object.keys(accepted)).toEqual([]);expect(()=>JSON.stringify(accepted)).toThrow('HOSTED_MIGRATION_TARGET_REVIEW_REQUIRED');
 expect(Object.isFrozen(connection)).toBe(true);expect(Object.isFrozen(connection.ssl)).toBe(true);
});
it('admits the exact direct endpoint and unnumbered regional session endpoint',()=>{
 expect(readHostedMigrationTarget({...target,mode:'direct',host:'db.'+expected.projectId+'.supabase.co',username:'postgres'},expected).forMigrationTools().user).toBe('postgres');
 expect(readHostedMigrationTarget({...target,host:'aws-us-east-2.pooler.supabase.com'},expected).forMigrationTools().host).toBe('aws-us-east-2.pooler.supabase.com');
});
it.each([
 {host:'db.untrusted.example'}, {host:'aws-0-us-east-2.pooler.supabase.com.untrusted.example'},
 {host:'aws-0-us-west-2.pooler.supabase.com'}, {port:6543}, {mode:'transaction'}, {database:'other'},
 {projectId:'zyxwvutsrqponmlkjihg'}, {username:'postgres'}, {password:''}, {password:'secret\nvalue'},
 {ssl:{rejectUnauthorized:false}}, {options:'-c role=postgres'}, {schemaVersion:2},
])('refuses target confusion and caller TLS/role overrides without echoing secrets: %o',patch=>{
 expect(()=>readHostedMigrationTarget({...target,...patch},expected)).toThrow(/^HOSTED_MIGRATION_TARGET_REVIEW_REQUIRED$/);
});
it('requires separate role-bootstrap acceptance for managed administrators and never authorizes apply',()=>{
 expect(reviewHostedMigrationObservation(observation)).toMatchObject({roleBootstrapReviewRequired:true,productionApplyAuthorized:false,productionReady:false});
 expect(reviewHostedMigrationObservation({...observation,superuser:true})).toMatchObject({roleBootstrapReviewRequired:false,productionApplyAuthorized:false,productionReady:false});
});
it.each([
 {serverVersion:160000},{database:'other'},{currentUser:'unexpected'},{createRole:false},{clusterIdentityReadable:false},
 {crestRelations:1},{crestRoles:1},{migrationRows:1},{sessionLockHeld:false},{crestRelations:-1},{superuser:'true'},
])('refuses unsupported or previously populated targets: %o',patch=>{
 expect(()=>reviewHostedMigrationObservation({...observation,...patch} as typeof observation)).toThrow(/^HOSTED_MIGRATION_TARGET_REVIEW_REQUIRED$/);
});
