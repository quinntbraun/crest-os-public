import {expect,it} from 'vitest';
import {compileManagedInstallScript,compileCurrentBusinessExport170ManagedInstallScript} from '../../src/tooling/managed-install-script.ts';
import type {ManagedInstallScriptInput} from '../../src/tooling/managed-install-script.ts';

function fixture():ManagedInstallScriptInput{return {database:'synthetic_install',roles:['crest_schema_owner','crest_auth_reader','crest_backup_reader','crest_command_owner','crest_tenant_reader'].map(name=>({name,bypassRls:name==='crest_backup_reader'})),namespaces:['crest','crest_commands','crest_private'].map(name=>({name,owner:'crest_schema_owner'})),temporaryCreates:[],extensionUsers:[],applicationSql:'-- trusted synthetic compiler fixture\n'+('SELECT 1;\n'.repeat(20)),privilegesSql:'-- trusted synthetic privilege fixture\n'+('SELECT 1;\n'.repeat(20)),historySql:'-- trusted synthetic history fixture\n'+('SELECT 1;\n'.repeat(20))};}
it('the170 compiler changes only the exact final migration count and identity',()=>{
 const previous=compileManagedInstallScript(fixture()),current=compileCurrentBusinessExport170ManagedInstallScript(fixture());
 const old=previous.script.replaceAll(previous.installerRole,'managed_fixture'),next=current.script.replaceAll(current.installerRole,'managed_fixture');
 expect(next).toBe(old.replace('<>169','<>170').replace('20270528185200','20270528185300').replace('managed_backup_read_access','current_business_source_exports'));
 expect(previous.productionReady).toBe(false);expect(current.productionReady).toBe(false);
});
it('the170 compiler preserves rejection of caller-added authority fields',()=>{
 expect(()=>compileCurrentBusinessExport170ManagedInstallScript({...fixture(),productionReady:true} as ManagedInstallScriptInput)).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
