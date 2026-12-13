// Real Git source archives with synthetic image bytes. No image or deployment acceptance.
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {recoveryDistributionFixture} from '../support/recovery-distribution-fixture.mjs';

test('current source packages frozen recovery rehearsals at their explicit historical schema',{timeout:120000},async()=>{
 const workspace=await mkdtemp(join(tmpdir(),'crest-distribution-'));
 const parts=[];for(const file of ['planning/MONEY_ACCOUNT_FEE150_ADOPTION.json','planning/OWNER_MONEY151_ADOPTION.json'])parts.push(...JSON.parse(await readFile(file,'utf8')).parts);
 const originalParts=new Map(parts.map(part=>[part.path,part.sha256]));
 const currentRegistry=await readFile('supabase/migration-checksums.json'),currentVersion=JSON.parse(currentRegistry).migrations.length;
 for(const version of new Set([138,146,169,currentVersion])){
  const distribution=await recoveryDistributionFixture(workspace,undefined,version!==138,version);
  assert.equal(distribution.imageKind,'synthetic');
  for(const [path,expected]of originalParts){const archived=execFileSync('tar',['-xOf',distribution.sourcePath,path],{stdio:'pipe',maxBuffer:16777216});assert.equal(createHash('sha256').update(archived).digest('hex'),expected,path);}
  assert.equal(distribution.manifest.compatibility.schemaMaximum,version);
  assert.equal(distribution.manifest.productionActivation,'blocked');
  const frozen=version===currentVersion?currentRegistry:await readFile(`tests/support/registered${version}-migration-checksums.json`);
  assert.deepEqual(await readFile(join(distribution.sourceRoot,'supabase/migration-checksums.json')),frozen);
  const migrations=JSON.parse(frozen).migrations;
  assert.equal(migrations.length,version);
  const files=await readdir(join(distribution.sourceRoot,'supabase/migrations'));
  assert.deepEqual(files.filter(file=>!file.endsWith('.sql')),['.gitkeep']);
  assert.deepEqual(files.filter(file=>file.endsWith('.sql')).sort(),migrations.map(row=>row.file).sort());
 }
});
