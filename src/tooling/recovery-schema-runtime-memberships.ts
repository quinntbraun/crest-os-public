import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {recoveryRuntimeCapabilities} from './recovery-runtime-fence.ts';
type Principal=Readonly<{name:string;capability:string;oid:number}>;
const verified=new WeakMap<object,Readonly<{snapshot:RecoveryBackupSnapshot;names:readonly string[]}>>();
function require(value:unknown):asserts value{if(!value)throw Error('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_REQUIRED');}
// Only inactive, unprivileged, non-owning, non-delegated single-capability runtime
// principals can be projected out. No raw name list or JSON is a catalog proof.
export async function captureRecoverySchemaRuntimeMemberships(snapshot:RecoveryBackupSnapshot,input:readonly Principal[],signal:AbortSignal){
 try{
  require(isLiveRecoveryBackupSnapshot(snapshot)&&Array.isArray(input)&&input.length>0&&input.length<=64);const principals=Object.freeze(input.map(row=>{require(row&&/^crest_[a-z0-9_]{1,57}$/.test(row.name)&&/[0-9]/.test(row.name)&&recoveryRuntimeCapabilities.some(capability=>capability===row.capability)&&Number.isSafeInteger(row.oid)&&row.oid>0&&row.oid<=4294967295);return Object.freeze({name:row.name,capability:row.capability,oid:row.oid});}));require(new Set(principals.map(row=>row.name)).size===principals.length&&new Set(principals.map(row=>row.oid)).size===principals.length);const names:string[]=[];
  for(const row of principals){signal.throwIfAborted();const role=(await snapshot.query(`SELECT oid,NOT(rolcanlogin OR rolinherit OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls) AND rolconfig IS NULL
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members m WHERE m.roleid=r.oid)
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_stat_activity a WHERE a.usesysid=r.oid)
   AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_shdepend d WHERE d.refclassid='pg_authid'::regclass AND d.refobjid=r.oid AND d.deptype='o') AS narrow FROM pg_catalog.pg_roles r WHERE rolname=$1`,[row.name])).rows[0];require(role?.oid===row.oid&&role.narrow===true);
   const memberships=(await snapshot.query(`SELECT cap.rolname,NOT m.admin_option AND NOT m.inherit_option AND m.set_option
    AND NOT(cap.rolcanlogin OR cap.rolinherit OR cap.rolsuper OR cap.rolcreatedb OR cap.rolcreaterole OR cap.rolreplication OR cap.rolbypassrls) AND cap.rolconfig IS NULL
    AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members parent WHERE parent.member=cap.oid) AS narrow
    FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles cap ON cap.oid=m.roleid WHERE m.member=$1`,[row.oid])).rows;require(memberships.length===1&&memberships[0].rolname===row.capability&&memberships[0].narrow===true);const projected=(await snapshot.query("SELECT format('%I.%I',$1::text,$2::text)::name::text AS name",[row.capability,row.name])).rows[0]?.name;require(typeof projected==='string'&&projected.length>0);names.push(projected);
  }
  const group=(await snapshot.query("SELECT cap.rolname AS capability,member.rolname AS name FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles cap ON cap.oid=m.roleid JOIN pg_catalog.pg_roles member ON member.oid=m.member WHERE cap.rolname~'^crest_' AND member.rolname~'^crest_' AND NOT cap.rolcanlogin AND NOT member.rolcanlogin AND format('%I.%I',cap.rolname,member.rolname)::name::text=ANY($1::text[]) LIMIT 1025",[names])).rows;require(group.length===principals.length&&group.every(row=>principals.some(principal=>principal.name===row.name&&principal.capability===row.capability)));
  signal.throwIfAborted();const result=Object.freeze({toJSON():never{throw Error('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_PRIVATE');}});verified.set(result,Object.freeze({snapshot,names:Object.freeze(names.sort())}));return result;
 }catch{throw Error('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_REQUIRED');}
}
export function recoverySchemaRuntimeMembershipNames(value:unknown,snapshot:RecoveryBackupSnapshot){const result=value&&typeof value==='object'?verified.get(value):undefined;require(result&&result.snapshot===snapshot&&isLiveRecoveryBackupSnapshot(snapshot));return result.names;}

// Discover retired runtime identities in the same live snapshot as the catalog.
// Discovery alone grants no exclusion: every row still passes the narrow-role
// and collision checks above. Permanent or unknown role edges remain visible.
export async function captureInactiveRecoverySchemaRuntimeMemberships(snapshot:RecoveryBackupSnapshot,signal:AbortSignal){
 require(isLiveRecoveryBackupSnapshot(snapshot));signal.throwIfAborted();
 const rows=(await snapshot.query(`SELECT member.rolname AS name,cap.rolname AS capability,member.oid
  FROM pg_catalog.pg_auth_members m JOIN pg_catalog.pg_roles cap ON cap.oid=m.roleid JOIN pg_catalog.pg_roles member ON member.oid=m.member
  WHERE cap.rolname=ANY($1::text[]) AND NOT member.rolcanlogin AND member.rolname~'^crest_[a-z0-9_]{1,57}$' AND member.rolname~'[0-9]'
  ORDER BY member.rolname COLLATE "C",cap.rolname COLLATE "C" LIMIT 65`,[[...recoveryRuntimeCapabilities]])).rows;
 require(rows.length<=64);return rows.length?captureRecoverySchemaRuntimeMemberships(snapshot,rows as Principal[],signal):null;
}
