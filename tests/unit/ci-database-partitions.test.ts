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
const closingChecks=['Verify complete closing business components and exact export migration rollback','Verify complete closing export through genuine MFA and scoped downloads'];
const nativeChecks=['Qualify the pinned native Storage test component','Verify native provider schema and least-privileged authority','Verify native exports, capacity contention, revocation and expired cleanup'];
const closingRecoveryCheck='Verify exact closing export core, restricted sources, restore and atomic installation';
const successorChecks=['Verify populated successor financial controls, source tampering and actual restoration','Verify complete successor operator CSV reimport and atomic managed installation','Verify complete successor business security and original metadata composition'];
const custody176Check='Verify exact176 retained installer custody';
const preparation176Check='Verify source-bound176 offline preparation and actual atomic rollback';
const execution176Check='Verify synthetic retained176 install and read-only reconciliation';
const extensions=new Set([...registeredSetup,'Verify field invariants, frozen recovery and registered End Job upgrade','Verify registered finance account configuration and independent restore',...closingChecks,...nativeChecks,closingRecoveryCheck,'Verify retained accounting successor without production admission',...successorChecks,custody176Check,preparation176Check,execution176Check]);
describe('required database partitions preserve the complete original command plan',()=>{
 it('requires the additional real psql and independent reconciliation scenario exactly once',()=>{
  const step=commands.find(row=>row.name===execution176Check)!;
  expect(step.condition).toBe("matrix.partition == 'storage'");
  expect(step.run).toBe('        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/installer176-catalog-session.test.mjs tests/integration/hosted-install176-execution.test.mjs tests/integration/private-windows-file.test.mjs');
  expect(commands.filter(row=>row.name===execution176Check)).toHaveLength(1);
 });
 it('retains every exact command in order without filtering or substitution',()=>{
  expect(commands.filter(row=>!extensions.has(row.name)).map(({name,run})=>({name,run}))).toEqual(baseline.commands.map(({name,run})=>({name,run})));
  expect(commands).toHaveLength(46);expect(new Set(commands.map(row=>row.name)).size).toBe(46);
 });
 it('runs each original business check exactly once and retains original failure-handling conditions',()=>{
  expect(database).toContain('partition: [domain, recovery, field, finance, storage, accounting-successor]');expect(database).toContain('fail-fast: false');
  for(const [index,current]of commands.filter(row=>!extensions.has(row.name)).entries()){
   const original=baseline.commands[index]!;
   if(baseline.setup.includes(current.name)){expect(current.condition).toBe(original.condition);continue;}
   const part=current.name==='Encrypted isolated database recovery drill'?'recovery':'domain';
   expect(current.condition).toBe(original.condition?"${{ !cancelled() && matrix.partition == '"+part+"' }}":"matrix.partition == '"+part+"'");
  }
 });
 it('requires every new successor financial/source/installer scenario without removing a predecessor check',()=>{
  const runs=['        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/unclassified174-financial-controls.test.mjs','        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/unclassified174-managed-source.test.mjs tests/integration/unclassified174-managed-install.test.mjs','        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/unclassified174-business-components.test.mjs'];
  for(const [index,name]of successorChecks.entries()){const step=commands.find(row=>row.name===name)!;expect(step.condition).toBe("matrix.partition == 'accounting-successor'");expect(step.run).toBe(runs[index]);expect(commands.filter(row=>row.name===name)).toHaveLength(1);}
 });
 it('adds exact176 custody as a separate mandatory command while preserving the original169 invocation',()=>{
  const step=commands.find(row=>row.name===custody176Check)!;expect(step.condition).toBe("matrix.partition == 'domain'");
  expect(step.run).toBe('        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/hosted-install176-custody.test.mjs');
  expect(commands.filter(row=>row.name===custody176Check)).toHaveLength(1);
 });
 it('requires the real176 preparation and atomic rollback without replacing prior commands',()=>{
  const step=commands.find(row=>row.name===preparation176Check)!;expect(step.condition).toBe("matrix.partition == 'domain'");expect(step.run).toBe('        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/hosted-install176-preparation.test.mjs');expect(commands.filter(row=>row.name===preparation176Check)).toHaveLength(1);
 });
 it('retains both exact registered commands once in independent required matrix entries',()=>{
  const moved=[["field","Verify field invariants, frozen recovery and registered End Job upgrade","test:field-registered"],["finance","Verify registered finance account configuration and independent restore","test:finance-registered"]];for(const [partition,name,script]of moved){const row=commands.find(row=>row.name===name)!;expect(row.condition).toBe("matrix.partition == '"+partition+"'");expect(row.run).toBe('        run: npm run '+script);expect(workflow.split('run: npm run '+script)).toHaveLength(2);}
  const setupCommands=['        run: |\n          bash tests/integration/ci-ubuntu-build-deps.sh\n          bash scripts/install-ci-ubuntu-build-deps.sh','        run: node scripts/install-pdf-tools.mjs','        run: node scripts/install-heic-tools.mjs --fixtures'];
  for(const [index,name]of registeredSetup.entries()){const row=commands.find(row=>row.name===name)!;expect(row.condition).toBe("matrix.partition == 'field' || matrix.partition == 'finance'");expect(row.run).toBe(setupCommands[index]);expect(workflow.indexOf(row.run)).toBeLessThan(workflow.indexOf('        run: npm run test:field-registered'));}
 });
 it('retains both original deadlines and the final dependency on all database matrix entries',()=>{
  expect(database).toContain('timeout-minutes: 45');
  const browser=workflow.slice(workflow.indexOf('  browser_workflows:'),workflow.indexOf('  checks:'));
  expect(browser).toContain('timeout-minutes: 35');expect(workflow).toContain('needs: [database_foundation, database_provider, authentication, browser_workflows, current_accounting175]');
 });
 it('requires both additional closing checks without changing the historical export mode',()=>{
  const runs=['        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/closing-business-export-components.test.mjs','        run: node --conditions=react-server --test --test-concurrency=1 tests/integration/current-business-export170-http.test.mjs'];
  for(const [index,name]of closingChecks.entries()){const step=commands.find(row=>row.name===name)!;expect(step.condition).toBe("matrix.partition == 'domain'");expect(step.run).toBe(runs[index]);}
  const scoped=database.slice(database.indexOf('      - name: '+closingChecks[1]),database.indexOf('      - name: Prove registered atomic conversion'));
  expect(scoped).toContain("CREST_TEST_CLOSING_EXPORT173: '1'");expect(scoped).toContain("CREST_TEST_SESSION_EXPORT_STORE: '1'");
 });
 it('keeps all84 task-entry observations per engine in the new required layout group',()=>{
  const runner=readFileSync(new URL('../../scripts/run-browser-group.mjs',import.meta.url),'utf8');
  expect(runner).toContain("if(selected==='workspace-layout'){");expect(runner).toContain('rows.length===84&&keys.size===84');expect(runner).toContain("['chromium','webkit']");
  expect(runner).toContain('Every browser matrix entry is required');expect(runner).toContain('missingScreenshots.length===0&&entryReports.every(report=>report.valid)');
 });
 it('requires native component qualification before both provider checks in its additional matrix entry',()=>{
  const setup=commands.find(row=>row.name===nativeChecks[0])!;expect(setup.condition).toBe("matrix.partition == 'storage'");expect(setup.run).toBe('        run: node scripts/install-native-storage-test-image.mjs');
  for(const name of nativeChecks.slice(1)){const current=commands.find(row=>row.name===name)!;expect(current.condition).toBe("matrix.partition == 'storage'");expect(commands.indexOf(setup)).toBeLessThan(commands.indexOf(current));}
  for(const key of ['CREST_TEST_CLOSING_EXPORT173','CREST_TEST_SESSION_EXPORT_STORE','CREST_TEST_NATIVE_STORAGE','CREST_TEST_NATIVE_QUOTA','CREST_TEST_NATIVE_CLEANUP'])expect(database.slice(database.indexOf('      - name: '+nativeChecks[2]))).toContain(key+": '1'");
  const recovery=commands.find(row=>row.name===closingRecoveryCheck)!;expect(recovery.condition).toBe("matrix.partition == 'storage'");
  for(const suffix of ['catalog','source','restoration','managed-install','fixture-cleanup'])expect(recovery.run).toContain('tests/integration/current-closing-export173-'+suffix+'.test.mjs');
 });
});
