import {expect,it} from 'vitest';
import {compileManagedInstallScript,managedInstallArchiveSelection} from '../../src/tooling/managed-install-script';
const sql='-- Pinned tool output is supplied only by the trusted operator compiler.\n'+'SELECT 1;\n'.repeat(10);
const input=()=>({database:'postgres',roles:['crest_schema_owner','crest_command_owner','crest_auth_reader','crest_backup_reader','crest_export'].map(name=>({name,bypassRls:name==='crest_backup_reader'})),namespaces:['crest','crest_private','crest_commands'].map(name=>({name,owner:'crest_schema_owner'})),temporaryCreates:[{schema:'crest_commands',role:'crest_command_owner'}],extensionUsers:['crest_schema_owner'],applicationSql:sql,privilegesSql:sql,historySql:sql});
const schemas='1; 1 1 SCHEMA - crest crest_schema_owner\n2; 1 2 SCHEMA - crest_private crest_schema_owner\n3; 1 3 SCHEMA - crest_commands crest_schema_owner\n';
it('selects application objects and exact ACLs without restoring provider defaults or namespaces',()=>{
 const listing=schemas+'4; 1 4 TABLE crest customers crest_schema_owner\n5; 0 0 ACL - SCHEMA crest crest_schema_owner\n6; 1 6 DEFAULT ACL - DEFAULT PRIVILEGES FOR TYPES crest_schema_owner\n7; 1 7 DEFAULT ACL - DEFAULT PRIVILEGES FOR TYPES supabase_auth_admin\n';
 const application=managedInstallArchiveSelection(listing,'application'),privileges=managedInstallArchiveSelection(listing,'privileges');
 expect(application).toContain('TABLE crest customers');expect(application).not.toContain('supabase_auth_admin');expect(privileges).not.toContain('TABLE crest customers');expect(privileges).toContain('DEFAULT PRIVILEGES FOR TYPES crest_schema_owner');expect(privileges).not.toMatch(/\d+; .* SCHEMA -/);
});
it.each(['auth','public','extensions','supabase_migrations','unreviewed'])('refuses an archive object in %s even with a Crest owner',schema=>{
 expect(()=>managedInstallArchiveSelection(schemas+'4; 1 4 TABLE '+schema+' sensitive crest_schema_owner\n','application')).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
it('rejects a repeated or missing schema entry and unknown object kind',()=>{
 for(const listing of [schemas+schemas,schemas.replace('3; 1 3 SCHEMA - crest_commands crest_schema_owner\n','')+'4; 1 4 TABLE crest customers crest_schema_owner\n',schemas+'4; 1 4 UNREVIEWED crest object crest_schema_owner\n'])expect(()=>managedInstallArchiveSelection(listing,'application')).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
it.each(['database','role-name','bypass','namespace','owner','duplicate-role','duplicate-permission','foreign-extension','nul'])('rejects unsafe compiler metadata: %s',kind=>{
 const value=input();
 if(kind==='database')value.database='postgres";SELECT 1;--';
 if(kind==='role-name')value.roles[0]!.name='postgres';
 if(kind==='bypass')value.roles[0]!.bypassRls=true;
 if(kind==='namespace')value.namespaces[0]!.name='auth';
 if(kind==='owner')value.namespaces[0]!.owner='postgres';
 if(kind==='duplicate-role')value.roles.push({...value.roles[0]!});
 if(kind==='duplicate-permission')value.temporaryCreates.push({...value.temporaryCreates[0]!});
 if(kind==='foreign-extension')value.extensionUsers.push('postgres');
 if(kind==='nul')value.applicationSql+='\0';
 expect(()=>compileManagedInstallScript(value)).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});

it('retains only the named 178 audit table comment and never replays it as a privilege',()=>{
 const table='4; 1 4 TABLE crest backup_runs crest_schema_owner\n5; 0 0 ACL - SCHEMA crest crest_schema_owner\n';
 const comment='6; 0 0 COMMENT crest TABLE backup_runs crest_schema_owner\n', listing=schemas+table+comment;
 expect(managedInstallArchiveSelection(listing,'application',178)).toContain(comment);
 expect(managedInstallArchiveSelection(listing,'privileges',178)).not.toContain(comment);
 expect(()=>managedInstallArchiveSelection(listing,'application',177)).toThrow();
 for(const replaced of ['',comment+comment,comment.replace('backup_runs','customers'),comment.replace('crest_schema_owner','crest_web'),comment.replace('crest TABLE','auth TABLE')])
  expect(()=>managedInstallArchiveSelection(schemas+table+replaced,'application',178)).toThrow();
});
