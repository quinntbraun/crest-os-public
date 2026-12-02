import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
type Step=Readonly<{name:string;condition:string|null;run:string}>;
const baseline=JSON.parse(readFileSync(new URL('../support/registered170-ci-database-commands.json',import.meta.url),'utf8')) as {source:string;setup:string[];commands:Step[]};
const workflow=readFileSync(new URL('../../.github/workflows/ci.yml',import.meta.url),'utf8');
const database=workflow.slice(workflow.indexOf('  database_foundation:\n'),workflow.indexOf('  database_provider:\n'));
const commands:Step[]=database.split(/(?=^ {6}- )/m).flatMap(part=>{
 const name=part.match(/^ {6}- name: (.+)$/m)?.[1],start=part.indexOf('        run:');
 return name&&start>=0?[{name,condition:part.match(/^ {8}if: (.+)$/m)?.[1]??null,run:part.slice(start).trimEnd()}]:[];
});
describe('required database partitions preserve the complete original command plan',()=>{
 it('retains every exact command in order without filtering or substitution',()=>{
  expect(commands.map(({name,run})=>({name,run}))).toEqual(baseline.commands.map(({name,run})=>({name,run})));
  expect(commands).toHaveLength(28);expect(new Set(commands.map(row=>row.name)).size).toBe(28);
 });
 it('runs each original business check exactly once and retains original failure-handling conditions',()=>{
  expect(database).toContain('partition: [domain, recovery]');expect(database).toContain('fail-fast: false');
  for(const [index,current]of commands.entries()){
   const original=baseline.commands[index]!;
   if(baseline.setup.includes(current.name)){expect(current.condition).toBe(original.condition);continue;}
   const part=current.name==='Encrypted isolated database recovery drill'?'recovery':'domain';
   expect(current.condition).toBe(original.condition?"${{ !cancelled() && matrix.partition == '"+part+"' }}":"matrix.partition == '"+part+"'");
  }
 });
 it('retains both original deadlines and the final dependency on all database matrix entries',()=>{
  expect(database).toContain('timeout-minutes: 45');
  const browser=workflow.slice(workflow.indexOf('  browser_workflows:'),workflow.indexOf('  checks:'));
  expect(browser).toContain('timeout-minutes: 35');expect(workflow).toContain('needs: [database_foundation, database_provider, authentication, browser_workflows]');
 });
 it('keeps all84 task-entry observations per engine in the new required layout group',()=>{
  const runner=readFileSync(new URL('../../scripts/run-browser-group.mjs',import.meta.url),'utf8');
  expect(runner).toContain("if(selected==='workspace-layout'){");expect(runner).toContain('rows.length===84&&keys.size===84');expect(runner).toContain("['chromium','webkit']");
  expect(runner).toContain('Every browser matrix entry is required');expect(runner).toContain('missingScreenshots.length===0&&entryReports.every(report=>report.valid)');
 });
});
