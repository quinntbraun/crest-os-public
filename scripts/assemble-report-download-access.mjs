import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {assembleUnclassified174} from './assemble-unclassified174.mjs';
export async function assembleReportDownloadAccess(){
 const histories=[],registries=[];
 for(const version of [157,158,173]){const registry=JSON.parse(await readFile(new URL('../tests/support/registered'+version+'-migration-checksums.json',import.meta.url)));assert.equal(registry.migrations.length,version);registries.push(registry);histories.push(registry.migrations.map(row=>[row.version,row.file.slice(15,-4)]));}
 for(const registry of registries)assert.deepEqual(registry.migrations,registries.at(-1).migrations.slice(0,registry.migrations.length));
 const successor=await assembleUnclassified174();histories.push([...histories.at(-1),[successor.migrationVersion,successor.migrationName]]);
 const template=await readFile(new URL('../planning/proposals/financial_report_download_access.sql',import.meta.url),'utf8');
 if(template.split('__KNOWN_REPORT_HISTORIES__').length!==2)throw Error('REPORT_DOWNLOAD_TEMPLATE_REQUIRED');
 return template.replace('__KNOWN_REPORT_HISTORIES__',JSON.stringify(histories).replaceAll("'","''"));
}
