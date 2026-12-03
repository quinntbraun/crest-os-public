import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {clickJsonResponse} from './click-json-response.mjs';
export async function exerciseExternalEvidenceBrowser158({page,origin,directory,context}){
 await page.goto(origin+'/owner-money');await expect(page.getByRole('heading',{name:'Account evidence',exact:true})).toBeVisible();
 const workspace=page.getByRole('region',{name:'Account evidence',exact:true});
 let lastBody,lastBinding;
 async function click(name,route){const {response,body}=await clickJsonResponse(page,response=>response.url()===origin+'/api/business/finance-accounts/'+route&&response.request().method()==='POST',()=>workspace.getByRole('button',{name,exact:true}).click());assert.equal(response.status(),200);lastBody=response.request().postDataJSON();lastBinding=response.request().headers()['x-crest-edit-binding'];return body;}
 await click('Load account evidence','owner-external-evidence-directory');
 await expect(workspace.getByRole('button',{name:'Add transaction evidence',exact:true})).toBeEnabled();await workspace.getByRole('button',{name:'Add transaction evidence',exact:true}).click();
 const editor=workspace.getByRole('region',{name:'Transaction evidence editor'}),id=randomUUID();
 await editor.getByLabel('Personal account',{exact:true}).selectOption({index:1});await editor.getByLabel('Provider namespace',{exact:true}).fill('BrowserEvidence');await editor.getByLabel('Provider transaction ID',{exact:true}).fill(id);
 await editor.getByLabel('Transaction date',{exact:true}).fill('2026-07-01');await editor.getByLabel('Signed transaction amount ($)',{exact:true}).fill('13.75');await editor.getByLabel('Provider status',{exact:true}).selectOption('confirmed');
 await editor.getByLabel('Source reference',{exact:true}).fill('Synthetic redacted provider transaction');await editor.getByLabel('Evidence file',{exact:true}).setInputFiles({name:'synthetic-redacted-evidence.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic redacted statement')});
 await expect(editor.getByText('Evidence fingerprint ready: synthetic-redacted-evidence.txt',{exact:true})).toBeVisible();await editor.getByLabel('Evidence reference',{exact:true}).fill('Synthetic excerpt retained separately');await editor.getByLabel('Reason for this review',{exact:true}).fill('Synthetic browser ownership review');
 await editor.getByRole('group',{name:'Portion 1',exact:true}).getByLabel('Treatment',{exact:true}).selectOption('business');await editor.getByRole('group',{name:'Portion 1',exact:true}).getByLabel('Signed portion ($)',{exact:true}).fill('4.75');await editor.getByRole('group',{name:'Portion 1',exact:true}).getByLabel('Reason for this portion',{exact:true}).fill('Synthetic Crest portion');
 await editor.getByRole('button',{name:'Add another portion',exact:true}).click();await editor.getByRole('group',{name:'Portion 2',exact:true}).getByLabel('Treatment',{exact:true}).selectOption('personal');await editor.getByRole('group',{name:'Portion 2',exact:true}).getByLabel('Signed portion ($)',{exact:true}).fill('9.00');await editor.getByRole('group',{name:'Portion 2',exact:true}).getByLabel('Reason for this portion',{exact:true}).fill('Synthetic excluded personal portion');
 await editor.getByRole('button',{name:'Review transaction evidence',exact:true}).click();await expect(editor.getByRole('heading',{name:'Review before saving',exact:true})).toBeVisible();
 await expect(editor.getByRole('button',{name:'Save reviewed evidence',exact:true})).toBeDisabled();await editor.getByRole('checkbox',{name:'I reviewed this evidence and explicitly identified its business, personal, and unresolved portions.',exact:true}).check();
 for(const width of[390,1440]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const axe=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(axe.violations.map(row=>row.id),[]);await page.screenshot({path:join(directory,'evidence-review-'+width+'.png'),fullPage:true});}
 const saved=await click('Save reviewed evidence','owner-external-evidence-save'),savedReference=lastBody.save.reference,savedBinding=lastBinding;assert.equal(saved.state,'committed');assert.equal(saved.receipt.identity.id,id);assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.owner-external-evidence.pending-reference.v1')),null);
 await click('Load account evidence','owner-external-evidence-directory');await click('All evidence','owner-external-evidence-directory');
 const row=workspace.getByRole('listitem').filter({hasText:id});await row.locator('summary').click();const done=page.waitForResponse(response=>response.url()===origin+'/api/business/finance-accounts/owner-external-evidence-history');await row.getByRole('button',{name:'View evidence history',exact:true}).click();assert.equal((await done).status(),200);
 await expect(workspace.getByRole('heading',{name:'Evidence history',exact:true})).toBeVisible();await workspace.getByRole('button',{name:'Record a new evidence version',exact:true}).click();
 const version=workspace.getByRole('region',{name:'Transaction evidence editor'});await version.getByLabel('Reason for this review',{exact:true}).fill('Synthetic clarified ownership review');await version.getByRole('button',{name:'Review transaction evidence',exact:true}).click();await version.getByRole('checkbox').check();const second=await click('Save reviewed evidence','owner-external-evidence-save');assert.equal(second.receipt.sequence,'2');assert.equal(second.receipt.previousRevisionId,saved.receipt.revisionId);
 // A lost-response/reload uses retained opaque references; no amount/document is stored.
 const retained={schemaVersion:1,businessId:saved.receipt.businessId,binding:savedBinding,reference:savedReference};
 await page.evaluate(reference=>sessionStorage.setItem('crest.owner-external-evidence.pending-reference.v1',JSON.stringify(reference)),retained);
 await page.reload();await workspace.getByRole('button',{name:'Load account evidence',exact:true}).click();await expect(workspace.getByRole('heading',{name:'Review the original save',exact:true})).toBeVisible();
 await expect(workspace.getByRole('button',{name:'Add transaction evidence',exact:true})).toBeDisabled();const recovered=await click('Check original evidence save','owner-external-evidence-lookup');assert.deepEqual(recovered,saved);assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.owner-external-evidence.pending-reference.v1')),null);
 assert(context);return {evidenceReactEditorSaved:true,sourceFileFingerprintOnDevice:true,explicitPartitionConfirmation:true,appendOnlyVersionEditor:true,originalCommittedRecoveredAfterReload:true,evidencePhoneAndDesktop:true};
}
