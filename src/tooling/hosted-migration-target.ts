// Connection admission for the hosted installer. This is deliberately separate
// from the disposable-test coordinator and never applies SQL or changes history.
export class HostedMigrationTargetError extends Error {
 constructor(){super('HOSTED_MIGRATION_TARGET_REVIEW_REQUIRED');this.name='HostedMigrationTargetError';}
}
type Connection=Readonly<{host:string;port:5432;database:'postgres';user:string;password:string;ssl:Readonly<{rejectUnauthorized:true;servername:string}>;connectionTimeoutMillis:5000;statement_timeout:5000;query_timeout:7000;application_name:'crest_hosted_install_preflight'}>;
function require(value:unknown):asserts value{if(!value)throw new HostedMigrationTargetError();}
class HostedMigrationTarget{
 #connection:Connection;
 constructor(connection:Connection){this.#connection=Object.freeze(connection);Object.freeze(this);}
 forMigrationTools():Connection{return this.#connection;}
 toJSON():never{throw new HostedMigrationTargetError();}
}
export function readHostedMigrationTarget(value:unknown,expected:Readonly<{projectId:string;region:string}>){
 require(/^[a-z]{20}$/.test(expected.projectId)&&expected.region==='us-east-2');
 require(value!==null&&typeof value==='object'&&!Array.isArray(value));
 const input=value as Record<string,unknown>,keys=['schemaVersion','projectId','mode','host','port','database','username','password'];
 require(Object.keys(input).length===keys.length&&keys.every(key=>Object.hasOwn(input,key)));
 require(input.schemaVersion===1&&input.projectId===expected.projectId&&input.port===5432&&input.database==='postgres');
 require(typeof input.host==='string'&&typeof input.username==='string'&&typeof input.password==='string'&&input.password.length>=8&&input.password.length<=4096&&!/[\0\r\n]/.test(input.password));
 if(input.mode==='direct')require(input.host==='db.'+expected.projectId+'.supabase.co'&&input.username==='postgres');
 else{
  require(input.mode==='session'&&/^aws-(?:[0-9]+-)?us-east-2\.pooler\.supabase\.com$/.test(input.host));
  require(input.username==='postgres.'+expected.projectId);
 }
 return new HostedMigrationTarget({host:input.host,port:5432,database:'postgres',user:input.username,password:input.password,
  ssl:Object.freeze({rejectUnauthorized:true,servername:input.host}),connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7000,application_name:'crest_hosted_install_preflight'});
}

export type HostedMigrationObservation=Readonly<{serverVersion:number;database:string;currentUser:string;superuser:boolean;createRole:boolean;clusterIdentityReadable:boolean;crestRelations:number;crestRoles:number;migrationRows:number;sessionLockHeld:boolean}>;
export function reviewHostedMigrationObservation(value:HostedMigrationObservation){
 require(Number.isSafeInteger(value.serverVersion)&&value.serverVersion>=170000&&value.serverVersion<180000&&value.database==='postgres'&&value.currentUser==='postgres');
 require([value.superuser,value.createRole,value.clusterIdentityReadable,value.sessionLockHeld].every(flag=>typeof flag==='boolean'));
 require([value.crestRelations,value.crestRoles,value.migrationRows].every(count=>Number.isSafeInteger(count)&&count>=0));
 require(value.sessionLockHeld&&value.createRole&&value.clusterIdentityReadable);
 // Existing installations must enter a receipt-backed upgrade/adoption path;
 // they are never mistaken for an empty fresh install or automatically reset.
 require(value.crestRelations===0&&value.crestRoles===0&&value.migrationRows===0);
 return Object.freeze({profile:'crest.hosted-migration-preflight.v1' as const,sessionConnectionVerified:true as const,
  emptyApplicationNamespaces:true as const,providerAdministratorReviewed:true as const,
  roleBootstrapReviewRequired:!value.superuser,productionApplyAuthorized:false as const,productionReady:false as const});
}
