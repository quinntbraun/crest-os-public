import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function exerciseUnclassifiedReports176({page,name,directory,counts,dates}){
 const before=await counts();
 await page.getByLabel(/^Balances through/).fill(dates.last);
 const trialReply=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/opening-report-trial-balance'));
 await page.getByRole('button',{name:'Load balances',exact:true}).click();
 const trial=await trialReply;assert.equal(trial.status(),200);assert.equal((await trial.json()).schemaVersion,16);
 await expect(page.getByRole('button',{name:'Download account balances',exact:true})).toBeVisible();
 await expect(page.getByText(/still needs? classification through this date/).first()).toBeVisible();
 const journalReply=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/opening-report-journal'));
 await page.getByRole('button',{name:'Load journal',exact:true}).click();
 const journal=await journalReply;assert.equal(journal.status(),200);assert.equal((await journal.json()).schemaVersion,21);
 await expect(page.getByRole('heading',{name:'Transaction history',exact:true})).toBeVisible();
 await page.getByLabel('From date',{exact:true}).fill(dates.first);await page.getByLabel('Through date',{exact:true}).fill(dates.last);
 const incomeReply=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/opening-report-income'));
 await page.getByRole('button',{name:'Load income statement',exact:true}).click();
 const income=await incomeReply;assert.equal(income.status(),200);assert.equal((await income.json()).schemaVersion,7);
 await expect(page.getByRole('button',{name:'Download income statement CSV',exact:true})).toBeVisible();
 assert.deepEqual(await counts(),before);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:join(directory,name+'-normal-reports.png'),fullPage:true});
 const violations=(await new AxeBuilder({page}).analyze()).violations.map(value=>({id:value.id,impact:value.impact,nodes:value.nodes.map(node=>({target:node.target,summary:node.failureSummary}))}));
 await writeFile(join(directory,name+'-normal-report-accessibility.json'),JSON.stringify(violations,null,2)+'\n');
 assert.deepEqual(violations,[]);
 return {normalReports176:true,trialVersion:16,incomeVersion:7,journalVersion:21,unresolvedWithdrawalWarningVisible:true,reportReadsDoNotPost:true,reportAxeViolations:0,reportHorizontalOverflow:false};
}
