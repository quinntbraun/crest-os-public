// Actual connection component, browser network events and synthetic unsaved input.
// No production authentication or financial command acceptance is implied.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {build} from 'vite';
import {chromium,expect} from '@playwright/test';

test('connection changes preserve unsaved work and never dispatch or reload',{timeout:120000},async()=>{
 const directory=resolve('.local/workspace-connection-'+randomUUID());
 await mkdir(directory,{recursive:false});
 const path=value=>resolve(value).replaceAll('\\','/');
 await writeFile(join(directory,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{WorkspaceConnection}from'${path('src/app/workspace-connection')}';import'${path('src/app/globals.css')}';import'${path('src/app/workspace-design.css')}';window.mount=()=>createRoot(document.getElementById('root')).render(<><WorkspaceConnection/><main><h1>Schedule</h1><p role="status">Schedule ready</p><label htmlFor="notes">Unsaved test notes</label><textarea id="notes"/></main></>);if(!location.search)window.mount();`);
 await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:join(directory,'bundle'),lib:{entry:join(directory,'entry.tsx'),formats:['iife'],name:'ConnectionBrowser',fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 let server,browser,requests=0;
 const errors=[];
 try{
  server=createServer(async(req,res)=>{
   requests++;
   if(req.url==='/app.js'||req.url==='/app.css'){
    res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript':'text/css');
    return res.end(await readFile(join(directory,'bundle',req.url.slice(1))));
   }
   res.setHeader('content-type','text/html');
   res.end('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connection review</title><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}});
  const context=await browser.newContext(),page=await context.newPage(),origin='http://127.0.0.1:'+server.address().port;
  page.on('pageerror',error=>errors.push(error.name));
  await page.goto(origin);
  const notes=page.getByLabel('Unsaved test notes'),notice=page.getByRole('complementary',{name:'Connection notice'});
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveCount(1);
  await expect(page.getByRole('status')).toHaveText('Schedule ready');
  await notes.fill('Synthetic notes must survive connection changes');
  await notes.focus();
  await page.evaluate(()=>{window.reviewMarker=true;});
  const before=requests;
  await context.setOffline(true);
  await expect(notice).toContainText('Your device is offline');
  await expect(notes).toBeFocused();
  await expect(notes).toHaveValue('Synthetic notes must survive connection changes');
  for(const width of [360,390,430,1440]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   if(width===360||width===1440)await page.screenshot({path:join(directory,'offline-'+width+'.png'),fullPage:true});
  }
  await context.setOffline(false);
  await expect(notice).toContainText('Your device is back online');
  await expect(notice).toContainText('does not confirm that a save succeeded');
  await expect(notes).toBeFocused();
  await expect(notes).toHaveValue('Synthetic notes must survive connection changes');
  assert.equal(await page.evaluate(()=>window.reviewMarker),true);
  await page.getByRole('button',{name:'Dismiss connection notice'}).click();
  await expect(notice).toHaveCount(0);
  await context.setOffline(true);
  await expect(notice).toContainText('Your device is offline');
  await context.setOffline(false);
  await expect(notice).toContainText('Your device is back online');
  assert.equal(requests,before);
  // Mount while already offline, without needing a network load in that state.
  await page.goto(origin+'/?deferred=1');
  await context.setOffline(true);
  await page.evaluate(()=>window.mount());
  await expect(notice).toContainText('Your device is offline');
  await context.setOffline(false);
  assert.deepEqual(errors,[]);
  const result={actualComponent:true,browserOfflineEvents:true,widths:[360,390,430,1440],noOverflow:true,inputAndFocusPreserved:true,noRequestsOrReloads:true,initialOfflineDetected:true,physicalIPhoneAccepted:false,directory};
  await writeFile(join(directory,'result.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
 }finally{
  await browser?.close();
  if(server)await new Promise(resolve=>server.close(resolve));
 }
});
