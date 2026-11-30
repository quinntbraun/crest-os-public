// Real Git source archives with synthetic image bytes. No image or deployment acceptance.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {recoveryDistributionFixture} from '../support/recovery-distribution-fixture.mjs';

test('current source packages frozen recovery rehearsals at their explicit historical schema',{timeout:120000},async()=>{
 const workspace=await mkdtemp(resolve('.local/recovery-distribution-version-'));
 for(const version of [138,146]){
  const distribution=await recoveryDistributionFixture(workspace,undefined,version===146,version);
  assert.equal(distribution.imageKind,'synthetic');
  assert.equal(distribution.manifest.compatibility.schemaMaximum,version);
  assert.equal(distribution.manifest.productionActivation,'blocked');
  const frozen=await readFile(`tests/support/registered${version}-migration-checksums.json`);
  assert.deepEqual(await readFile(join(distribution.sourceRoot,'supabase/migration-checksums.json')),frozen);
  const migrations=JSON.parse(frozen).migrations;
  assert.equal(migrations.length,version);
  const files=await readdir(join(distribution.sourceRoot,'supabase/migrations'));
  assert.deepEqual(files.filter(file=>!file.endsWith('.sql')),['.gitkeep']);
  assert.deepEqual(files.filter(file=>file.endsWith('.sql')).sort(),migrations.map(row=>row.file).sort());
 }
});
