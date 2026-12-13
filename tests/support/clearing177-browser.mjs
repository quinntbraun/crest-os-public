import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit,expect} from '@playwright/test';
import {waitForSessionAdmissionCapacity} from './session-admission-capacity.mjs';
import {layout,accessible} from './owner-activity177-browser.mjs';

async function exercise({page,name,width,origin,admin,owner,firstOn}) {
  const source='Bank support '+name;
  const reference='Posted entry '+name;
  const button=text=>page.getByRole('button',{name:text,exact:true});
  const visible=locator=>expect(locator).toBeVisible({timeout:20000});
  const heading=text=>visible(page.getByRole('heading',{name:text,exact:true}));
  const sizes=async phase=>{
    for(const size of [320,360,768,width])await layout(page,name+'-clearing-'+phase,size);
    await accessible(page);
  };
  async function evidence(label){
    await page.getByLabel('Document reference').fill(label);
    await page.getByLabel(/Supporting file up to/).setInputFiles({name:'synthetic.txt',mimeType:'text/plain',buffer:Buffer.from(label)});
    await page.getByRole('textbox',{name:'Reason',exact:true}).fill('Synthetic check for '+label);
  }
  async function post(amount,lose=false){
    await button('Review entry').click();
    await heading('Review before posting');
    if(lose)await sizes('preview');
    await page.getByRole('checkbox').check();
    if(lose)await page.route('**/finance-accounts/unclassified-incoming-save',async route=>{
      const response=await route.fetch();
      assert.equal(response.status(),200);
      await route.abort('failed');
    },{times:1});
    await button('Post $'+amount).click();
    if(lose){
      await heading('Check the original save');
      const original=await page.evaluate(()=>sessionStorage.getItem('crest.clearing.pending-reference.v1'));
      assert(original&&!original.includes('Bank support')&&!original.includes('Posted entry')&&!original.includes('Synthetic'));
      await page.reload();
      await heading('Check the original save');
      await button('Check original save').click();
    }
    await heading('Entry posted');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.clearing.pending-reference.v1')),null);
    await button('Return to entries').click();
  }
  const totals=async()=>(await admin.query(`SELECT
    (SELECT count(*)::int FROM crest.money_movements WHERE business_id=$1) AS bank,
    (SELECT count(*)::int FROM crest.clearing_decisions WHERE business_id=$1) AS decisions,
    (SELECT count(*)::int FROM crest.financial_events WHERE business_id=$1) AS events`,[owner.business])).rows[0];
  const before=await totals();
  await page.goto(origin+'/settings/accounts/clearing',{waitUntil:'domcontentloaded'});
  await visible(button('Record a deposit'));
  await button('Withdrawals').click();
  await visible(button('Search'));
  await expect(button('Withdrawals')).toHaveAttribute('aria-pressed','true');
  await button('Supplier claims').click();
  await heading('Claim history');
  await button('Deposits').click();
  await button('Record a deposit').click();
  await heading('Record a deposit');
  const channel=page.getByLabel('Actual bank or wallet');
  const bank=await channel.locator('option',{hasText:'Synthetic dedicated bank'}).getAttribute('value');
  await channel.selectOption(bank);
  await page.getByLabel('Statement transaction ID').fill(reference);
  await page.getByLabel('Bank date').fill(firstOn);
  await page.getByLabel('Amount in USD').fill('14.27');
  await page.getByLabel('Follow up by').fill(firstOn);
  await page.getByLabel('Next step').fill('Identify account holder');
  await evidence(source);
  await sizes('form');
  await post('14.27',name==='chromium');
  assert.deepEqual(await totals(),{...before,bank:before.bank+1,events:before.events+1});
  const deposit=page.getByRole('button',{name:new RegExp(source)});
  await visible(deposit);
  await sizes('directory');
  await deposit.click();
  await heading('Identify the deposit');
  await sizes('item');
  await button('Customer funds').click();
  await heading('Customer funds');
  await page.locator('select[name=target]').selectOption({index:1});
  await page.getByLabel('Posting date').fill(firstOn);
  await page.getByLabel('Amount in USD').fill('4.27');
  await evidence('Customer confirmation '+name);
  await post('4.27',name==='webkit');
  await visible(deposit);
  await expect(deposit).toContainText('$10.00 open');
  assert.deepEqual(await totals(),{bank:before.bank+1,decisions:before.decisions+1,events:before.events+2});
  await deposit.click();
  await heading('Deposit history');
  await page.locator('summary',{hasText:'Customer funds'}).click();
  await visible(button('Correct this entry'));
  await accessible(page);
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await visible(page.getByText(/private records are hidden/));
  await expect(page.getByText(source)).toHaveCount(0);
}
export async function exerciseClearingBrowser(fixture) {
  const {admin,owner,origin,credential}=fixture;
  await mkdir('.local/review',{recursive:true});
  for(const [engine,name,width] of [[chromium,'chromium',1365],[webkit,'webkit',390]]){
    await waitForSessionAdmissionCapacity({client:admin,actor:owner.actor},{reserve:107});
    const browser=await engine.launch({headless:true});
    try{
      const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:860},hasTouch:name==='webkit',
        reducedMotion:name==='webkit'?'reduce':'no-preference'});
      await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
      const page=await context.newPage();
      const exceptions=[],statuses=[];
      page.on('pageerror',error=>exceptions.push(error.name));
      page.on('response',response=>{
        if(response.url().includes('/api/'))statuses.push([new URL(response.url()).pathname.split('/').at(-1),response.status()]);
      });
      try{
        await exercise({...fixture,page,name,width});
        assert.deepEqual(exceptions,[]);
        assert(statuses.every(([,code])=>code===200));
      }catch(error){
        await page.screenshot({path:'.local/review/owner-report-'+name+'-clearing-failure.png',fullPage:true});
        console.log(JSON.stringify({name,statuses,exceptions,errorName:error.name,
          testFrame:error.stack?.split('\n').find(line=>line.includes('clearing177-browser.mjs'))?.split('mjs:').at(-1),
          assertion:Array.isArray(error.actual)?error.actual.slice(0,20):undefined}));
        throw Error('CLEARING_BROWSER_CHECK_FAILED',{cause:error});
      }
    }finally{await browser.close();}
  }
}
