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
const registeredSetup=['Install registered-workflow system dependencies','Install registered-workflow PDF inspector','Install registered-workflow HEIC fixtures'];
const extensions=new Set([...registeredSetup,'Verify field invariants, frozen recovery and registered End Job upgrade','Verify registered finance account configuration and independent restore']);
describe('required database partitions preserve the complete original command plan',()=>{
 it('retains every exact command in order without filtering or substitution',()=>{
  expect(commands.filter(row=>!extensions.has(row.name)).map(({name,run})=>({name,run}))).toEqual(baseline.commands.map(({name,run})=>({name,run})));
  expect(commands).toHaveLength(33);expect(new Set(commands.map(row=>row.name)).size).toBe(33);
 });
 it('runs each original business check exactly once and retains original failure-handling conditions',()=>{
  expect(database).toContain('partition: [domain, recovery, field, finance]');expect(database).toContain('fail-fast: false');
  for(const [index,current]of commands.filter(row=>!extensions.has(row.name)).entries()){
   const original=baseline.commands[index]!;
   if(baseline.setup.includes(current.name)){expect(current.condition).toBe(original.condition);continue;}
   const part=current.name==='Encrypted isolated database recovery drill'?'recovery':'domain';
   expect(current.condition).toBe(original.condition?"${{ !cancelled() && matrix.partition == '"+part+"' }}":"matrix.partition == '"+part+"'");
  }
 });
 it('retains both exact registered commands once in independent required matrix entries',()=>{
  const moved=[["field","Verify field invariants, frozen recovery and registered End Job upgrade","test:field-registered"],["finance","Verify registered finance account configuration and independent restore","test:finance-registered"]];for(const [partition,name,script]of moved){const row=commands.find(row=>row.name===name)!;expect(row.condition).toBe("matrix.partition == '"+partition+"'");expect(row.run).toBe('        run: npm run '+script);expect(workflow.split('run: npm run '+script)).toHaveLength(2);}
  const setupCommands=['        run: |\n          bash tests/integration/ci-ubuntu-build-deps.sh\n          bash scripts/install-ci-ubuntu-build-deps.sh','        run: node scripts/install-pdf-tools.mjs','        run: node scripts/install-heic-tools.mjs --fixtures'];
  for(const [index,name]of registeredSetup.entries()){const row=commands.find(row=>row.name===name)!;expect(row.condition).toBe("matrix.partition == 'field' || matrix.partition == 'finance'");expect(row.run).toBe(setupCommands[index]);expect(workflow.indexOf(row.run)).toBeLessThan(workflow.indexOf('        run: npm run test:field-registered'));}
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
