import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {build} from 'vite';
import {chromium,webkit,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {randomUUID} from 'node:crypto';

export async function buildUnclassified174Browser(directory){
 assert.equal(process.env.CREST_ENV,'test');await mkdir(directory,{recursive:true});
 await build({configFile:false,root:process.cwd(),publicDir:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production'),'process.env':'{}'},build:{outDir:resolve(directory),emptyOutDir:false,lib:{entry:resolve('tests/support/unclassified174-browser-entry.tsx'),formats:['iife'],name:'CrestAccountingAcceptance',fileName:()=> 'workspace.js',cssFileName:'workspace'},sourcemap:false,minify:true,reportCompressedSize:false,rolldownOptions:{onwarn(w){if(w.code!=='MODULE_LEVEL_DIRECTIVE')throw Error('WORKSPACE_BUILD_FAILED:'+w.code);}}}});
 const js=await readFile(join(directory,'workspace.js')),css=Buffer.concat([await readFile('src/app/globals.css'),await readFile('src/app/workspace-design.css'),await readFile(join(directory,'workspace.css'))]);
 assert(js.length<=2097152);assert(css.length<=262144);for(const text of ['crest_commands.','AUTHENTICATION_RUNTIME_PRIVATE','CREST_TEST_DATABASE_URL'])assert(!js.includes(text));
 return {js,css,html:Buffer.from('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Crest OS accounting acceptance</title><link rel="stylesheet" href="/workspace.css"></head><body><div id="review-root"></div><script src="/workspace.js" defer></script></body></html>')};
}

export async function exerciseUnclassified174Browser({origin,credential,original,directory,counts}){
 const results=[];
 for(const [name,engine,width,height]of [['chromium',chromium,1365,1000],['webkit',webkit,390,844]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height},reducedMotion:'reduce'});
   await context.addCookies([{name:'__Host-crest_session',value:credential,url:origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
   const page=await context.newPage(),errors=[],responses=[];page.on('pageerror',error=>errors.push(error.name));
   page.on('response',response=>{const path=new URL(response.url()).pathname;if(path.startsWith('/api/'))responses.push({path,status:response.status()});});
   await page.goto(origin+'/accounting-acceptance');await expect(page.getByRole('heading',{name:'Unclassified money',exact:true})).toBeVisible();
   await page.screenshot({path:join(directory,name+'-initial-viewport.png'),fullPage:false});
   await page.getByRole('button',{name:'Load accounts',exact:true}).click();
   try{await expect(page.getByLabel('Business account',{exact:true})).toBeVisible();}catch(error){await page.screenshot({path:join(directory,name+'-load-failure.png'),fullPage:true});console.log(JSON.stringify({browserStage:'account-list',engine:name,responses,errors}));throw error;}
   await page.screenshot({path:join(directory,name+'-loaded-viewport.png'),fullPage:false});
   await page.getByLabel('Business account',{exact:true}).selectOption(original.channel.channelId);
   await page.getByLabel('Transaction date',{exact:true}).fill(original.actualOn);await page.getByLabel('Amount withdrawn ($)',{exact:true}).fill('12.34');
   const reference='Synthetic '+name+' statement '+randomUUID();await page.getByLabel('Statement transaction reference',{exact:true}).fill(reference);
   await page.getByLabel('Supporting statement or notice',{exact:true}).setInputFiles({name:'synthetic-statement.txt',mimeType:'text/plain',buffer:Buffer.from('Fictional reviewed bank evidence '+name)});
   await expect(page.getByText('Document identified.',{exact:true})).toBeVisible();
   await page.getByLabel('What is still unknown?',{exact:true}).fill('Investigate the purpose of this synthetic withdrawal');
   await page.getByLabel('Review by',{exact:true}).fill(original.resolutionTask.dueOn);await page.getByLabel('Next action',{exact:true}).fill('Check the fictional supplier invoice');
   await page.screenshot({path:join(directory,name+'-entry.png'),fullPage:true});
   const reviewResponse=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/unclassified-outflow-review'),{timeout:10000}).catch(()=>null);
   await page.getByRole('button',{name:'Review withdrawal',exact:true}).click();
   try{await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeVisible();}catch(error){
    const response=await reviewResponse;if(response)await writeFile(join(directory,name+'-review-response.json'),JSON.stringify({status:response.status(),request:response.request().postDataJSON(),response:await response.json()},null,2)+'\n');
    await page.screenshot({path:join(directory,name+'-review-failure.png'),fullPage:true});
    console.log(JSON.stringify({browserStage:'review',engine:name,responses,errors,invalidFields:await page.locator('form input,form textarea,form select').evaluateAll(inputs=>inputs.filter(input=>!input.checkValidity()).map(input=>input.name))}));throw error;
   }
   await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeFocused();
   await expect(page.getByRole('button',{name:'Record withdrawal',exact:true})).toBeDisabled();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   const violations=(await new AxeBuilder({page}).analyze()).violations;assert.deepEqual(violations.map(v=>({id:v.id,impact:v.impact})),[]);
   const reviewBox=await page.getByRole('heading',{name:'Review before recording',exact:true}).boundingBox(),recordBox=await page.getByRole('button',{name:'Record withdrawal',exact:true}).boundingBox(),ackBox=await page.getByRole('checkbox').boundingBox();assert(reviewBox&&reviewBox.y>=0&&recordBox&&recordBox.y+recordBox.height<=height&&ackBox&&ackBox.y>=0&&ackBox.y+ackBox.height<=height);
   await page.screenshot({path:join(directory,name+'-viewport.png'),fullPage:false});await page.screenshot({path:join(directory,name+'-review.png'),fullPage:true});
   await page.getByRole('button',{name:'Back to details',exact:true}).focus();await page.keyboard.press('Enter');
   const accountField=page.getByLabel('Business account',{exact:true});await expect(accountField).toBeFocused();await expect(accountField).toHaveValue(original.channel.channelId);await expect(page.getByLabel('Amount withdrawn ($)',{exact:true})).toHaveValue('12.34');await expect(page.getByLabel('Transaction date',{exact:true})).toHaveValue(original.actualOn);await expect(page.getByText('Document identified.',{exact:true})).toBeVisible();
   const detailsBox=await accountField.boundingBox();assert(detailsBox&&detailsBox.y>=0&&detailsBox.y+detailsBox.height<=height);await page.screenshot({path:join(directory,name+'-back-details-viewport.png'),fullPage:false});
   await page.getByRole('button',{name:'Review withdrawal',exact:true}).click();await expect(page.getByRole('heading',{name:'Review before recording',exact:true})).toBeFocused();await expect(page.getByRole('button',{name:'Record withdrawal',exact:true})).toBeDisabled();
   const before=await counts();await page.getByRole('checkbox').check();await page.getByRole('button',{name:'Record withdrawal',exact:true}).click();
   await expect(page.getByRole('heading',{name:'Withdrawal recorded',exact:true})).toBeVisible();const after=await counts();assert.equal(after.events,before.events+1);assert.equal(after.movements,before.movements+1);
   assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-outflow.pending-reference.v1')),null);
   await page.getByRole('button',{name:'Load recorded withdrawals',exact:true}).click();
   await expect(page.getByRole('button',{name:'View history for '+reference,exact:true})).toBeVisible();
   await page.getByRole('button',{name:'View history for '+reference,exact:true}).click();
   await expect(page.getByRole('heading',{name:'Classification history',exact:true})).toBeVisible();await expect(page.getByText('No classification has been recorded yet.',{exact:true})).toBeVisible();
   assert.deepEqual(await counts(),after);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await expect(page.getByRole('heading',{name:'Classification history',exact:true})).toBeFocused();const historyBox=await page.getByRole('heading',{name:'Classification history',exact:true}).boundingBox(),historyStatusBox=await page.getByText('Classification totals alone do not establish that the period is ready to close.',{exact:true}).boundingBox();assert(historyBox&&historyBox.y>=0&&historyStatusBox&&historyStatusBox.y+historyStatusBox.height<=height);
   await page.screenshot({path:join(directory,name+'-history-viewport.png'),fullPage:false});await page.screenshot({path:join(directory,name+'-history.png'),fullPage:true});
   const retained=await page.evaluate(()=>Object.fromEntries(Object.keys(sessionStorage).map(key=>[key,sessionStorage.getItem(key)])));assert(!JSON.stringify(retained).includes(reference));
   await page.reload();await expect(page.getByRole('heading',{name:'Unclassified money',exact:true})).toBeVisible();assert.deepEqual(await counts(),after);assert.deepEqual(errors,[]);
   results.push({engine:name,viewport:{width,height},actualProductComponent:true,genuineMfaAndHttp:true,reviewBeforeSave:true,keyboardReturnToDetails:true,returnPreservesDraft:true,newFinancialEvents:1,newMoneyMovements:1,directoryAndClassificationHistory:true,reloadDoesNotRepeatSave:true,horizontalOverflow:false,axeViolations:0,fullApplicationComposition:false});
   await context.close();
  }finally{await browser.close();}
 }
 return results;
}
