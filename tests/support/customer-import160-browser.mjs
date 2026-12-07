import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {recoveryCluster} from './recovery-drill.mjs';
import {sourceExportBrowserFixture} from './source-export-browser-fixture.mjs';

// Fictional data only. Source addresses are retained as notes, not asserted as
// verified addresses; creating a vehicle does not assert current ownership.
export async function exerciseCustomerImport160({current176=false}={}){
 assert.equal(typeof current176,'boolean');
 const rows=Array.from({length:160},(_,i)=>[
  'synthetic-'+String(i+1).padStart(3,'0'),'Synthetic rehearsal customer '+(i+1),
  i<159?(i<100?'317':'463')+'555'+String(100+i%100).padStart(4,'0'):'',
  i<4?'synthetic-import-'+i+'@example.test':'',i<42?'synthetic-vehicle-'+i:'',
  i<42?'Synthetic vehicle '+i:'',i<76?'Synthetic source address '+i+' requires verification':'','ignored-historical-balance',
 ]);
 const csv=['Id,Name,Phone,Email,VId,Vehicle,Notes,Balance',...rows.map(row=>row.join(','))].join('\n');
 const source='Synthetic 160-customer rehearsal',namespace='synthetic-160-rehearsal';
 const previous=process.env.CREST_TEST_DATABASE_URL,cluster=previous===undefined?await recoveryCluster():null;
 if(cluster)process.env.CREST_TEST_DATABASE_URL=cluster.testDatabaseUrl;
 let fixture,browser,page;
 const directory='.local/review/customer-import160-'+randomUUID();await mkdir(directory,{recursive:true});
 try{
  fixture=await sourceExportBrowserFixture({product:true,workspace:true,legacyContactMatches:true,legacyContactBatches:true,
   legacyContactEffects:true,legacyContactTargets:true,legacyContactDecisions:true,legacyContactApprovals:true,
   legacyContactApplications:'background',automaticContactImport:true,legacyContactDownloads:true,legacyImport172:true,legacyImport176:current176});
  assert.equal((await fixture.client.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,current176?176:172);
  const counts=async()=>(await fixture.client.query(`SELECT
   (SELECT count(*)::int FROM crest.customers WHERE business_id=$1) AS customers,
   (SELECT count(*)::int FROM crest.vehicles WHERE business_id=$1) AS vehicles,
   (SELECT count(*)::int FROM crest.customer_vehicles WHERE business_id=$1) AS relationships,
   (SELECT count(*)::int FROM crest.financial_events WHERE business_id=$1) AS financial_events`,[fixture.business])).rows[0];
  const before=await counts();
  browser=await chromium.launch();const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:1000},reducedMotion:'reduce'});page=await context.newPage();
  page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',()=>errors.push('BROWSER_PAGE_ERROR'));
  await page.goto(fixture.origin+'/sign-in');const credentials=fixture.credentials();
  await page.getByLabel('Email',{exact:true}).fill(credentials.email);await page.getByLabel('Password',{exact:true}).fill(credentials.password);
  const left=30000-Date.now()%30000;if(left<5000)await delay(left+100);
  await page.getByLabel('Authenticator code',{exact:true}).fill(fixture.credentials().code);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('heading',{name:'Session verified',exact:true})).toBeVisible();
  await page.goto(fixture.origin+'/customers/import-review');
  await page.getByLabel('Contact CSV',{exact:true}).setInputFiles({name:'synthetic-160.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
  await page.getByLabel('Customer ID',{exact:true}).selectOption('Id');await page.getByLabel('Customer name',{exact:true}).selectOption('Name');
  await page.getByText('Additional customer details',{exact:true}).click();
  for(const [label,column]of [['Phone','Phone'],['Email','Email'],['Customer notes','Notes']])await page.getByLabel(label,{exact:true}).selectOption(column);
  await page.getByText('Vehicle details',{exact:true}).click();await page.getByLabel('Vehicle ID',{exact:true}).selectOption('VId');await page.getByLabel('Vehicle label',{exact:true}).selectOption('Vehicle');
  await page.getByRole('button',{name:'Review file',exact:true}).click();
  const save=page.getByRole('form',{name:'Save import draft',exact:true});await save.getByLabel('Source name').fill(source);await save.getByRole('button',{name:'Save import draft',exact:true}).click();await expect(save).toContainText('Import draft saved.');
  await page.getByText('Saved import drafts',{exact:true}).click();await page.getByRole('button',{name:'Open draft: '+source,exact:true}).click();
  await expect(page.getByRole('button',{name:'Edit decision for record 2',exact:true})).toBeVisible();
  {
   const row=2,edit=page.getByRole('button',{name:'Edit decision for record '+row,exact:true});
   await edit.click();const editor=page.getByRole('region',{name:'Decision for record '+row,exact:true});
   const sourceKey=editor.getByLabel('Source key');await expect(sourceKey).toBeVisible();
   if(await sourceKey.isEditable())await sourceKey.fill(namespace);else await expect(sourceKey).toHaveValue(namespace);
   await editor.getByLabel('Customer decision').selectOption('create');
   await editor.getByLabel('Vehicle decision').selectOption('create');
   await editor.getByRole('button',{name:'Save decision',exact:true}).click();await expect(editor.getByRole('status')).toContainText('Decision saved.');await editor.getByRole('button',{name:'Close decision',exact:true}).click();
  }
  const batch=(await fixture.client.query('SELECT id FROM crest.legacy_contact_batches WHERE business_id=$1 AND source_label=$2',[fixture.business,source])).rows;
  assert.equal(batch.length,1);
  assert.equal(await fixture.prepareLegacyContactDecisions(batch[0].id,namespace,rows.slice(1).map((_,i)=>({row:i+3,vehicle:i+1<42}))),159);
  assert.deepEqual(await counts(),before);
  const panel=page.getByRole('region',{name:'Review and approve import',exact:true}),status=panel.getByRole('status',{name:'Import approval status',exact:true});
  await panel.getByRole('button',{name:'Check import status'}).click();await expect(status).toHaveText('Saved decisions checked.');
  await panel.getByRole('checkbox',{name:'I reviewed these saved decisions.'}).check();await panel.getByRole('button',{name:'Approve saved decisions'}).click();await expect(status).toHaveText('Approval recorded.');
  await panel.getByRole('checkbox',{name:'I’m ready to apply this approved import.'}).check();
  const queued=page.waitForResponse(response=>response.url().endsWith('/api/business/customers/legacy-batches/apply'));
  await panel.getByRole('button',{name:'Start import',exact:true}).click();assert.equal((await queued).status(),202);
  const results=panel.getByRole('region',{name:'Import results',exact:true});await expect(results.getByRole('heading',{name:'Import completed'})).toBeVisible({timeout:60000});
  const after=await counts();assert.equal(after.customers-before.customers,160);assert.equal(after.vehicles-before.vehicles,42);
  assert.equal(after.relationships,before.relationships);assert.equal(after.financial_events,before.financial_events);
  const imported=(await fixture.client.query(`SELECT count(*)::int AS customers,count(c.phone_raw)::int AS phones,count(c.email_raw)::int AS emails,
   count(c.notes)::int AS notes,count(c.customer_since)::int AS inferred_since FROM crest.legacy_contact_external_identities i
   JOIN crest.customers c ON (c.business_id,c.id)=(i.business_id,i.customer_id)
   WHERE i.business_id=$1 AND i.source_namespace=$2 AND i.entity_kind='customer'`,[fixture.business,namespace])).rows[0];
  assert.deepEqual(imported,{customers:160,phones:159,emails:4,notes:76,inferred_since:0});
  assert.equal((await fixture.client.query('SELECT count(*)::int AS n FROM crest.legacy_contact_external_identities WHERE business_id=$1 AND source_namespace=$2',[fixture.business,namespace])).rows[0].n,202);
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await results.screenshot({path:directory+'/results-'+width+'.png'});
  }
  const audit=await new AxeBuilder({page}).include('.legacy-approval').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(audit.violations.map(item=>item.id),[]);
  await page.reload();await page.getByText('Saved import drafts',{exact:true}).click();await page.getByRole('button',{name:'Open draft: '+source,exact:true}).click();await expect(page.getByRole('heading',{name:'Import completed'})).toBeVisible();
  assert.deepEqual(await counts(),after);assert.deepEqual(errors,[]);
  const customerFacts=async()=>(await fixture.client.query('SELECT to_jsonb(c) AS value FROM crest.customers c WHERE business_id=$1 ORDER BY id',[fixture.business])).rows;
  const savedCustomers=await customerFacts();
  for(const [index,search,width]of [[0,rows[0][3],390],[100,rows[100][2],390],[159,rows[159][1],1440]]){
   await page.setViewportSize({width,height:1000});await page.goto(fixture.origin+'/customers');
   await page.getByLabel('Customer search',{exact:true}).fill(search);await page.getByRole('button',{name:'Search customers',exact:true}).click();
   const contact=page.getByRole('button',{name:rows[index][1],exact:true}).locator('..').locator('.customer-contact'),contactBox=await contact.boundingBox();assert(contactBox);
   await page.mouse.click(contactBox.x+contactBox.width/2,contactBox.y+contactBox.height/2);
   const editor=page.getByRole('form',{name:'Customer editor',exact:true});
   await expect(editor.getByLabel('Customer name',{exact:true})).toHaveValue(rows[index][1]);
   const phone=editor.getByLabel('Phone value',{exact:true});await phone.focus();await expect(phone).toHaveValue(rows[index][2]);
   await expect(editor.getByLabel('Email value',{exact:true})).toHaveValue(rows[index][3]);
   await editor.getByText('Notes and more customer details',{exact:true}).click();
   await expect(editor.getByLabel('Notes',{exact:true})).toHaveValue(rows[index][6]);
   await expect(editor.getByLabel('Customer-since date',{exact:true})).toHaveValue('');
   const name=editor.getByLabel('Customer name',{exact:true}),notes=editor.getByLabel('Notes',{exact:true});
   const optedOut=await editor.getByLabel('Customer has opted out of outreach',{exact:true}).isChecked();
   if(rows[index][2]&&!optedOut){
    await expect(page.getByRole('link',{name:'Call '+rows[index][1],exact:true})).toHaveAttribute('href','tel:'+rows[index][2]);
    await expect(page.getByRole('link',{name:'Text '+rows[index][1],exact:true})).toHaveAttribute('href','sms:'+rows[index][2]);
   }else{
    await expect(page.getByRole('link',{name:'Call '+rows[index][1],exact:true})).toHaveCount(0);
    await expect(page.getByRole('link',{name:'Text '+rows[index][1],exact:true})).toHaveCount(0);
   }
   await name.fill('x'.repeat(201));await expect(name).toHaveAttribute('aria-invalid','true');
   await expect(editor.getByRole('button',{name:'Save customer',exact:true})).toBeDisabled();
   await expect(page.getByRole('link',{name:'Call '+rows[index][1],exact:true})).toHaveCount(0);
   await editor.getByRole('link',{name:'Enter a customer name using 1–200 characters.',exact:true}).click();await expect(name).toBeFocused();
   await name.fill(rows[index][1]);await expect(name).not.toHaveAttribute('aria-invalid','true');
   await notes.fill('x'.repeat(2001));await expect(notes).toHaveAttribute('aria-invalid','true');
   await editor.getByText('Notes and more customer details',{exact:true}).click();
   await editor.getByRole('link',{name:'Keep notes within 2,000 characters and remove unsupported characters.',exact:true}).click();await expect(notes).toBeFocused();
   await notes.fill(rows[index][6]);await expect(notes).not.toHaveAttribute('aria-invalid','true');
   await page.setViewportSize({width,height:width===390?844:900});await page.evaluate(()=>scrollTo(0,0));
   await page.screenshot({path:directory+'/crm-viewport-'+index+'-'+width+'.png'});
   const customerAxe=await new AxeBuilder({page}).include('.customer-profile-identity').include('form[aria-label="Customer editor"]').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(customerAxe.violations.map(item=>item.id),[]);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const crmAudit=await new AxeBuilder({page}).include('.customer-record-editor').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(crmAudit.violations.map(item=>item.id),[]);
   await editor.screenshot({path:directory+'/crm-'+index+'-'+width+'.png'});
  }
  assert.deepEqual(await customerFacts(),savedCustomers);assert.deepEqual(await counts(),after);assert.deepEqual(errors,[]);
  const typography=await page.evaluate(()=>({root:getComputedStyle(document.documentElement).fontFamily,body:getComputedStyle(document.body).fontFamily,label:getComputedStyle(document.querySelector('label')).fontFamily,bundledFontLoaded:document.fonts.check('16px "IBM Plex Sans"')}));assert([typography.root,typography.body,typography.label].every(family=>family.includes('IBM Plex Sans')));assert.equal(typography.bundledFontLoaded,true);
  await writeFile(directory+'/proof.json',JSON.stringify({syntheticOnly:true,sourceSchemaVersion:current176?176:172,genuineProviderMfa:true,actualReactHttps:true,customers:160,phones:159,emails:4,vehicles:42,sourceNotes:76,stableIdentities:202,uiDecisionSample:1,additionalDecisionsPreparedByVerifiedFixtureCommands:159,approvalAndApplicationThroughUi:true,backgroundQueue:true,reloadDoesNotDuplicate:true,noInferredCustomerSince:true,noOwnershipInferred:true,noFinancialEvents:true,viewportWidths:[390,1440],axeViolations:0,realCustomersImported:0,productionActivation:false},null,2)+'\n');
  console.log(JSON.stringify({directory,syntheticCustomersImported:160,realCustomersImported:0}));
 }catch(error){
  if(page){await page.screenshot({path:directory+'/failure.png',fullPage:true});await writeFile(directory+'/failure-status.json',JSON.stringify({statuses:await page.locator('[role=status],[role=alert]').allTextContents()},null,2)+'\n');}
  console.error(JSON.stringify({directory,syntheticOnly:true}));throw error;
 }finally{
  try{await browser?.close();}finally{try{await fixture?.close();}finally{if(cluster){if(previous===undefined)delete process.env.CREST_TEST_DATABASE_URL;else process.env.CREST_TEST_DATABASE_URL=previous;await cluster.close();}}}
 }
}
