import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {held171HistoryMatches,normalizeHeld171SchemaPresentation} from '../../src/tooling/current171-schema-normalization.ts';
const registry=JSON.parse(await readFile('tests/support/current170-frozen-migration-checksums.json','utf8'));
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),{version:'20270528185400',name:'period_closing_current'}];
test('the held presentation rule admits only the complete exact171 history',()=>{
 assert.equal(held171HistoryMatches(history),true);
 for(const changed of [history.slice(0,-1),[...history,{version:'20270528185500',name:'future'}],[...history.slice(0,170),{...history[170],name:'other'}],history.toReversed()])assert.equal(held171HistoryMatches(changed),false);
 for(let index=0;index<170;index++){const changed=structuredClone(history);changed[index].name+='changed';assert.equal(held171HistoryMatches(changed),false,'changed predecessor '+index);}
});
test('a lookalike snapshot cannot authorize normalization or issue a query',async()=>{
 let queries=0;await assert.rejects(()=>normalizeHeld171SchemaPresentation({query:async()=>{queries++;return {rows:history};}},[],new AbortController().signal),/HELD171_SCHEMA_PRESENTATION_REQUIRED/);assert.equal(queries,0);
});
