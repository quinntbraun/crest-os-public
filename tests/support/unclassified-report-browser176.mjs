import {exerciseCompleteJournal176} from './complete-journal-browser176.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {clickBufferedJsonResponse} from './click-buffered-json-response.mjs';

export async function exerciseUnclassifiedReports176({page,name,directory,counts,dates,expectedJournalIds}){
 const before=await counts();
 await page.getByLabel(/^Balances through/).fill(dates.last);
 const endpoint=route=>new URL('/api/business/finance-accounts/'+route,page.url()).href;
 const trial=await clickBufferedJsonResponse(page,endpoint('opening-report-trial-balance'),()=>page.getByRole('button',{name:'Load balances',exact:true}).click());
 assert.equal(trial.response.status(),200);assert.equal(trial.body.schemaVersion,16);
 await expect(page.getByRole('button',{name:'Download account balances',exact:true})).toBeVisible();
 await expect(page.getByText(/still needs? classification through this date/).first()).toBeVisible();
 const journal=await clickBufferedJsonResponse(page,endpoint('opening-report-journal'),()=>page.getByRole('button',{name:'Load journal',exact:true}).click());
 assert.equal(journal.response.status(),200);assert.equal(journal.body.schemaVersion,21);
 await expect(page.getByRole('heading',{name:'Transaction history',exact:true})).toBeVisible();
 await page.getByLabel('From date',{exact:true}).fill(dates.first);await page.getByLabel('Through date',{exact:true}).fill(dates.last);
 const income=await clickBufferedJsonResponse(page,endpoint('opening-report-income'),()=>page.getByRole('button',{name:'Load income statement',exact:true}).click());
 assert.equal(income.response.status(),200);assert.equal(income.body.schemaVersion,7);
 await expect(page.getByRole('button',{name:'Download income statement CSV',exact:true})).toBeVisible();
 const completeProof=expectedJournalIds?await exerciseCompleteJournal176({page,expectedIds:expectedJournalIds,firstPageCount:journal.body.rows.length}):null;
 assert.deepEqual(await counts(),before);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await page.screenshot({path:join(directory,name+'-normal-reports.png'),fullPage:true});
 const violations=(await new AxeBuilder({page}).analyze()).violations.map(value=>({id:value.id,impact:value.impact,nodes:value.nodes.map(node=>({target:node.target,summary:node.failureSummary}))}));
 await writeFile(join(directory,name+'-normal-report-accessibility.json'),JSON.stringify(violations,null,2)+'\n');
 assert.deepEqual(violations,[]);
 return {...completeProof,normalReports176:true,trialVersion:16,incomeVersion:7,journalVersion:21,unresolvedWithdrawalWarningVisible:true,reportReadsDoNotPost:true,reportAxeViolations:0,reportHorizontalOverflow:false};
}
