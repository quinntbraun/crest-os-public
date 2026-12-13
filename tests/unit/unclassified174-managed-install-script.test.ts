import {expect,it} from 'vitest';
import {compileCurrentClosingExport173ManagedInstallScript,compileUnclassified174ManagedInstallScript,type ManagedInstallScriptInput} from '../../src/tooling/managed-install-script.ts';

function fixture():ManagedInstallScriptInput{return {database:'synthetic_install',roles:['crest_schema_owner','crest_auth_reader','crest_backup_reader','crest_command_owner','crest_tenant_reader','crest_native_export_owner'].map(name=>({name,bypassRls:name==='crest_backup_reader'})),namespaces:['crest','crest_commands','crest_private'].map(name=>({name,owner:'crest_schema_owner'})),temporaryCreates:[],extensionUsers:[],applicationSql:'-- trusted synthetic compiler fixture\n'+('SELECT 1;\n'.repeat(20)),privilegesSql:'-- trusted synthetic privilege fixture\n'+('SELECT 1;\n'.repeat(20)),historySql:'-- trusted synthetic history fixture\n'+('SELECT 1;\n'.repeat(20))};}

it('retains the entire predecessor installer including native-export MFA controls',()=>{
 const previous=compileCurrentClosingExport173ManagedInstallScript(fixture()),current=compileUnclassified174ManagedInstallScript(fixture());
 const old=previous.script.replaceAll(previous.installerRole,'managed_fixture'),next=current.script.replaceAll(current.installerRole,'managed_fixture');
 expect(next).toBe(old.replace('<>173','<>174').replace('20270528185600','20270529185600').replace('current_closing_private_exports','unclassified_money_current_successor'));
 expect(current.productionReady).toBe(false);
});
it('refuses a missing native-export role rather than omitting its MFA boundary',()=>{
 const value=fixture();expect(()=>compileUnclassified174ManagedInstallScript({...value,roles:value.roles.filter(role=>role.name!=='crest_native_export_owner')})).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
it('refuses caller-added production authority',()=>{
 expect(()=>compileUnclassified174ManagedInstallScript({...fixture(),productionReady:true} as ManagedInstallScriptInput)).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
