import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {PDFiumLibrary} from '@hyzyla/pdfium';
import {chromium, webkit, expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {waitForSessionAdmissionCapacity} from './session-admission-capacity.mjs';

export async function layout(page, name, width) {
  await page.setViewportSize({width, height: width > 500 ? 960 : 820});
  await page.evaluate(() => document.fonts.ready);
  const dimensions = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll('button:not(:disabled), summary')].filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width && rect.height && (rect.width < 43.99 || rect.height < 43.99);
    }).map(el => el.tagName),
  }));
  assert(dimensions.overflow <= 0, name + ' ' + width + ' overflow ' + dimensions.overflow);
  assert.deepEqual(dimensions.small, []);
  await page.screenshot({path: '.local/review/owner-report-' + name + '-' + width + '.png', fullPage: true});
}
export async function accessible(page) {
  const checks = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  assert.deepEqual(checks.violations.map(v => [v.id, v.nodes.map(n => n.target)]), []);
}

export async function verifyOutputs(page, admin, owner, engine, {
  sourceSchemaVersion=177, expectedRows=102, posting='capital_recognition_expense',
}={}) {
  await page.getByText('Download reports',{exact:true}).click();
  const names = ['Download Excel','General ledger CSV','Mileage log PDF'];
  if (engine === 'chromium') names.push('General ledger PDF','Operating review PDF','Mileage log CSV','Operating review CSV');
  const library = await PDFiumLibrary.init({wasmBinary:await readFile(new URL(import.meta.resolve('@hyzyla/pdfium/pdfium.wasm')))});
  try {
    for (const label of names) {
      const [download] = await Promise.all([page.waitForEvent('download',{timeout:35000}),
        page.getByRole('button',{name:label,exact:true}).click()]);
      const file = '.local/review/owner-' + engine + '-' + download.suggestedFilename();
      await download.saveAs(file);
      const bytes = await readFile(file), sha = createHash('sha256').update(bytes).digest('hex');
      const result = await admin.query(`SELECT delta->'after' AS scope FROM crest_private.audit_events
        WHERE business_id=$1 AND actor_id=$2 AND entity_kind='finance_export_accesses'
          AND action='authorized_handoff' AND delta->'after'->>'sha256'=$3`, [owner.business,owner.actor,sha]);
      assert.equal(result.rowCount,1);
      const {scope} = result.rows[0];
      assert.equal(scope.filename,download.suggestedFilename());
      assert.equal(scope.profile,'crest.financial-report-download.v2');
      assert.equal(scope.sourceSchemaVersion,sourceSchemaVersion);
      assert.equal(scope.byteSize,bytes.length);
      if (file.endsWith('.xlsx')) {
        const archive = unzipSync(bytes);
        assert.equal(Object.keys(archive).filter(name=>name.match(/^xl\/worksheets\/sheet\d+\.xml$/)).length,15);
        const book = strFromU8(archive['xl/workbook.xml']);
        for (const sheet of ['Trial balance','Reconciliation','Invoices','Payments','Completed jobs']) assert(book.includes(sheet));
        const ledger = strFromU8(archive['xl/worksheets/sheet4.xml']);
        assert(ledger.includes(posting));
        assert(!ledger.includes('<f>'));
        assert.equal(ledger.match(/<row /g)?.length,expectedRows+1);
      } else if (file.endsWith('.pdf')) {
        const document = await library.loadDocument(bytes);
        try {
          const first = document.getPage(0);
          try { assert(first.getText().includes(label.replace(' PDF',''))); } finally { first.close(); }
          if (label === 'General ledger PDF' && expectedRows>=100) assert(document.getPageCount()>1);
        } finally { document.destroy(); }
      } else {
        const contents = bytes.toString();
        assert(contents.includes('Snapshot SHA-256'));
        if (label === 'General ledger CSV') assert(contents.includes(posting));
      }
    }
  } finally {
    library.destroy();
  }
}

async function referenceHistory({page,origin,admin,owner,name,width}) {
  const button=title=>page.getByRole('button',{name:title,exact:true});
  const counts=async()=>(await admin.query(`SELECT
    (SELECT count(*) FROM crest.financial_events WHERE business_id=$1) AS events,
    (SELECT count(*) FROM crest.money_movements WHERE business_id=$1) AS money,
    (SELECT count(*) FROM crest.journal_lines WHERE business_id=$1) AS lines,
    (SELECT count(*) FROM crest.jobs WHERE business_id=$1) AS jobs,
    (SELECT count(*) FROM crest.invoices WHERE business_id=$1) AS invoices`,[owner.business])).rows[0];
  const before=await counts();
  const csv='Type,Date,Name,Service,Status,Amount,ID\r\n'+
    'job,2021-06-12,"Synthetic, Legacy",Detail,paid,107.15,J-1\r\n'+
    'invoice,2021-02-30,Invalid,Detail,closed,107.15,I-9\r\n'+
    'payment,2021-06-12,"Synthetic, Legacy",Detail,received,107.15,P-1\r\n';
  async function stage() {
    await page.goto(origin+'/reports/review',{waitUntil:'domcontentloaded'});
    await page.locator('input[type=file]').setInputFiles({name:'history.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await page.getByLabel('Source name').fill('Mobile reference '+name);
    for(const [i,value] of ['Type','Date','Name','Service','Status','Amount','ID'].entries()){
      await page.getByRole('combobox').nth(i).selectOption(value);
    }
    await button('Check mapping').click();
    await button('Preview rows 2–4').click();
    await expect(page.getByRole('heading',{name:'Review import'})).toBeVisible({timeout:25000});
  }
  await stage();
  await expect(page.getByText(/3 rows · 2 eligible · 0 matched · 1 rejected/)).toBeVisible();
  await expect(page.getByText('Use a valid date in YYYY-MM-DD format.')).toBeVisible();
  await expect(button('Approve 2 reference records')).toBeDisabled();
  await accessible(page);
  await layout(page,name+'-preview',320);
  await layout(page,name+'-preview',width);
  if (name==='chromium') {
    await page.route('**/finance-accounts/owner-review-save',async route=>{
      const response=await route.fetch();
      assert.equal(response.status(),200);
      await route.abort('failed');
    },{times:1});
  }
  await page.getByRole('checkbox').check();
  await button('Approve 2 reference records').click();
  if(name==='chromium'){
    await expect(page.getByText(/save is unconfirmed/)).toBeVisible({timeout:15000});
    await page.reload();
  }
  await expect(page.getByText('Approved · Reference only')).toBeVisible({timeout:20000});
  await page.getByRole('link',{name:'View history'}).click();
  await expect(page.getByRole('heading',{name:'Reference history'})).toBeVisible({timeout:15000});
  await page.getByRole('searchbox').fill('Mobile reference '+name);
  await button('Search').click();
  await expect(page.getByText('1–2 of 2')).toBeVisible();
  await expect(page.locator('summary')).toHaveCount(2);
  await layout(page,name+'-history',width);
  await stage();
  await expect(page.getByText(/3 rows · 0 eligible · 2 matched · 1 rejected/)).toBeVisible();
  await page.getByRole('checkbox').check();
  await button('Finish review without adding records').click();
  await expect(page.getByText('Approved · Reference only')).toBeVisible({timeout:15000});
  assert.deepEqual(await counts(),before);
}

export async function exerciseOwnerActivityBrowser({origin, credential, owner, admin, firstOn, lastOn, expected}) {
  await mkdir('.local/review', {recursive: true});
  for (const [engine, name, width] of [[chromium,'chromium',1365], [webkit,'webkit',390]]) {
    await waitForSessionAdmissionCapacity({client: admin, actor: owner.actor}, {reserve: 62});
    const browser = await engine.launch({headless: true});
    try {
      const context = await browser.newContext({
        ignoreHTTPSErrors: true, viewport: {width,height: 844}, hasTouch: name === 'webkit',
        reducedMotion: 'reduce',
      });
      await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
      const page = await context.newPage();
      const statuses = [], exceptions = [];
      page.on('pageerror', e => exceptions.push(e.name));
      page.on('response', response => {
        if (response.url().includes('/api/')) statuses.push([new URL(response.url()).pathname, response.status()]);
      });
      const button = title => page.getByRole('button', {name:title, exact: true});
      try {
        await page.goto(origin + '/accounting-acceptance', {waitUntil:'domcontentloaded'});
        await expect(page.getByText(/^Financial cutoff \d{4}-\d{2}-\d{2}$/)).toBeVisible({timeout:20000});
        await button('This week').click();
        await expect(button('This week')).toHaveAttribute('aria-pressed', 'true', {timeout:15000});
        await button('This month').click();
        await expect(button('This month')).toHaveAttribute('aria-pressed', 'true', {timeout:15000});
        await button('Year to date').click();
        await expect(button('Year to date')).toHaveAttribute('aria-pressed', 'true', {timeout:15000});
        await page.getByText('Custom dates',{exact:true}).click();
        await page.getByLabel('Start',{exact:true}).fill(firstOn);
        await page.getByLabel('End',{exact:true}).fill(lastOn);
        await button('Apply dates').click();
        await expect(page.getByText('Edit dates',{exact:true})).toBeVisible({timeout:15000});
        await expect(page.getByText(expected, {exact:true}).first()).toBeVisible();
        for (const size of [320, 360, 768, width]) await layout(page,name,size);
        await accessible(page);
        await page.getByRole('button',{name:/^Posted expenses/i}).last().click();
        const sheet = page.getByRole('dialog');
        await expect(sheet.locator('details').first()).toBeVisible({timeout:15000});
        await sheet.getByRole('combobox').selectOption('category');
        await expect(sheet.getByRole('button',{name:/sources?/i}).first()).toBeVisible({timeout:15000});
        await sheet.getByRole('button',{name:/sources?/i}).first().click();
        await expect(sheet.locator('details').first()).toBeVisible({timeout:15000});
        await sheet.locator('summary').first().click();
        await expect(sheet.getByText('Source ID',{exact:true}).first()).toBeVisible();
        await accessible(page);
        await layout(page,name+'-detail',width);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        for (const item of ['Collections', 'Jobs', 'Customers', 'Mileage', 'Review']) {
          await button(item).click();
          await expect(button(item)).toHaveAttribute('aria-pressed','true');
          await layout(page, name + '-' + item.toLowerCase(), width);
        }
        await waitForSessionAdmissionCapacity({client:admin,actor:owner.actor},{reserve:90});
        await verifyOutputs(page,admin,owner,name);
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
        await expect(page.getByText(/Reports paused/)).toBeVisible();
        await expect(page.getByText(expected, {exact:true})).toHaveCount(0);
        await waitForSessionAdmissionCapacity({client:admin,actor:owner.actor},{reserve:85});
        await referenceHistory({page,origin,admin,owner,name,width});
        assert.deepEqual(exceptions, []);
        assert(statuses.every(([,status]) => status === 200));
        assert(statuses.some(([url]) => url.endsWith('/owner-activity')));
      } catch (error) {
        await page.screenshot({path: '.local/review/owner-report-' + name + '-failure.png', fullPage:true});
        console.log(JSON.stringify({name,statuses,exceptions,errorName:error.name,
          testFrame: error.stack?.split('\n').find(line=>line.includes('owner-activity177-browser.mjs'))?.split('mjs:').at(-1),
          assertion:error.actual?.length<100&&Array.isArray(error.actual)?error.actual:undefined}));
        // The outer fixture only exposes the sanitized error name and frame.
        throw Error('OWNER_REPORT_BROWSER_CHECK_FAILED', {cause: error});
      }
    } finally {
      await browser.close();
    }
  }
}
