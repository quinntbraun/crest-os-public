import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {expect} from '@playwright/test';
import {clickBufferedJsonResponse} from './click-buffered-json-response.mjs';
export async function exerciseCompleteJournal176({page,expectedIds,firstPageCount}){
 const ids=await expectedIds();assert(ids.length>firstPageCount);const pending=page.waitForEvent('download');void pending.catch(()=>{});
 const handoff=await clickBufferedJsonResponse(page,new URL('/api/business/finance-accounts/report-download-access',page.url()).href,()=>page.getByRole('button',{name:'Download all selected lines',exact:true}).click());
 assert.equal(handoff.response.status(),200);assert.equal(handoff.body.state,'authorized_handoff');const download=await pending;assert.equal(await download.failure(),null);const bytes=await readFile(await download.path()),text=bytes.toString('utf8');assert.equal(download.suggestedFilename(),handoff.body.scope.filename);assert.equal(bytes.length,handoff.body.scope.byteSize);assert.equal(createHash('sha256').update(bytes).digest('hex'),handoff.body.scope.sha256);
 assert(text.includes('All journal lines for this selection; source-pinned pages'));assert(text.includes('"More pages","false"'));assert(text.includes('"Reconciliation verified","false"'));for(const id of ids)assert.equal(text.split('"'+id+'"').length-1,1);assert.equal((text.match(/^"[0-9]{4}-[0-9]{2}-[0-9]{2}","[a-f0-9-]{36}",/gm)??[]).length,ids.length);await expect(page.getByText('Download requested.',{exact:true})).toBeVisible();return {completeSelectedJournalCsv:true,downloadedLines:ids.length,sourcePinnedPages:true,exactAuthorizedBytes:true};
}
