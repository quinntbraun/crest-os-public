import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {sourceExportBrowserFixture} from '../support/source-export-browser-fixture.mjs';
import {capacityBrowserOptions} from '../support/mobile-capacity.mjs';
import {exerciseAudit,provisionAudit} from '../support/recovery-publication-native.mjs';
import {checkRecoveryScreen} from '../support/recovery-publication-browser.mjs';

test('Independent signed test catalog, restricted append-only backup audit and session-bound owner status',{timeout:420000},async t=>{
  const cluster=await recoveryCluster();
  const previous=process.env.CREST_TEST_DATABASE_URL;
  process.env.CREST_TEST_DATABASE_URL=cluster.testDatabaseUrl;
  let f;
  try{
    f=await sourceExportBrowserFixture({...capacityBrowserOptions,syntheticRecoveryStatus:true});
    await exerciseAudit(f,await provisionAudit(f));
    for(const name of ['chromium','webkit'])await t.test(name,()=>checkRecoveryScreen(f,name));
  }finally{
    if(previous===undefined)delete process.env.CREST_TEST_DATABASE_URL;else process.env.CREST_TEST_DATABASE_URL=previous;
    try{await f?.close();}finally{await cluster.close();}
  }
});
