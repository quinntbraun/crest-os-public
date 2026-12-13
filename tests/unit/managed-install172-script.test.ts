import {expect,it} from 'vitest';
import {compileCurrentPeriodClosing171ManagedInstallScript,compileCurrentPeriodClosing172ManagedInstallScript} from '../../src/tooling/managed-install-script.ts';
import type {ManagedInstallScriptInput} from '../../src/tooling/managed-install-script.ts';

function fixture():ManagedInstallScriptInput{return {database:'synthetic_install',roles:['crest_schema_owner','crest_auth_reader','crest_backup_reader','crest_command_owner','crest_tenant_reader'].map(name=>({name,bypassRls:name==='crest_backup_reader'})),namespaces:['crest','crest_commands','crest_private'].map(name=>({name,owner:'crest_schema_owner'})),temporaryCreates:[],extensionUsers:[],applicationSql:'-- trusted synthetic compiler fixture\n'+('SELECT 1;\n'.repeat(20)),privilegesSql:'-- trusted synthetic privilege fixture\n'+('SELECT 1;\n'.repeat(20)),historySql:'-- trusted synthetic history fixture\n'+('SELECT 1;\n'.repeat(20))};}
it('the172 compiler changes only the exact final migration count and identity',()=>{
 const previous=compileCurrentPeriodClosing171ManagedInstallScript(fixture()),current=compileCurrentPeriodClosing172ManagedInstallScript(fixture());
 const old=previous.script.replaceAll(previous.installerRole,'managed_fixture'),next=current.script.replaceAll(current.installerRole,'managed_fixture');
 expect(next).toBe(old.replace('<>171','<>172').replace('20270528185400','20270528185500').replace('period_closing_current','period_closing_runtime_permissions'));
 expect(previous.productionReady).toBe(false);expect(current.productionReady).toBe(false);
});
it('the172 compiler preserves rejection of caller-added authority fields',()=>{
 expect(()=>compileCurrentPeriodClosing172ManagedInstallScript({...fixture(),productionReady:true} as ManagedInstallScriptInput)).toThrow('MANAGED_INSTALL_SCRIPT_REVIEW_REQUIRED');
});
