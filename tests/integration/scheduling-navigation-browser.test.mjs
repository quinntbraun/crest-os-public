// Actual workspace navigation with synthetic content. This presentation check
// does not authenticate a production user or accept a live deployment.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {build} from 'vite';
import {chromium,expect} from '@playwright/test';

test('scheduling navigation keeps booking tools and removes unfinished money tools',{timeout:120000},async()=>{
 const directory=resolve('.local/scheduling-navigation-'+randomUUID());
 await mkdir(directory,{recursive:false});
 const path=value=>resolve(value).replaceAll('\\','/');
 await writeFile(join(directory,'navigation.ts'),'export const usePathname=()=>"/schedule";');
 await writeFile(join(directory,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{WorkspaceFrame}from'${path('src/app/workspace-frame')}';import'${path('src/app/globals.css')}';import'${path('src/app/workspace-design.css')}';createRoot(document.getElementById('root')).render(<WorkspaceFrame workspaceMode={location.search?'test':'production'} releaseScope="scheduling"><main><h1>Schedule</h1><p>Synthetic booking workspace</p></main></WorkspaceFrame>);`);
 await build({configFile:false,logLevel:'error',resolve:{alias:{'next/navigation':join(directory,'navigation.ts')}},define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{outDir:join(directory,'bundle'),lib:{entry:join(directory,'entry.tsx'),formats:['iife'],name:'SchedulingNavigation',fileName:()=> 'app.js',cssFileName:'app'},minify:false}});
 let server,browser;
 const errors=[];
 try{
  server=createServer(async(req,res)=>{
   if(req.url==='/app.js'||req.url==='/app.css'){
    res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8');
    return res.end(await readFile(join(directory,'bundle',req.url.slice(1))));
   }
   res.setHeader('content-type','text/html; charset=utf-8');
   res.end('<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Scheduling navigation review</title><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...process.env.CREST_TEST_BROWSER_EXECUTABLE?{executablePath:process.env.CREST_TEST_BROWSER_EXECUTABLE}:{}});
  const page=await browser.newPage(),origin='http://127.0.0.1:'+server.address().port;
  page.on('pageerror',error=>errors.push(error.name));
  await page.goto(origin);
  for(const width of [360,390,430,1440]){
   await page.setViewportSize({width,height:900});
   await expect(page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Schedule',exact:true})).toBeVisible();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.equal(await page.locator('a[href="/expenses"],a[href="/settings/accounts"]').count(),0);
   await page.screenshot({path:join(directory,'scheduling-'+width+'.png'),fullPage:true});
  }
  await page.getByRole('button',{name:'Find a tool',exact:true}).click();
  const search=page.getByRole('dialog',{name:'Find a tool'});
  for(const href of ['/customers','/quotes','/schedule','/export-files'])await expect(search.locator(`a[href="${href}"]`)).toHaveCount(1);
  await page.getByLabel('Search workspace tools').fill('accounting');
  await expect(search.getByRole('link')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.goto(origin+'?test');
  await expect(page.locator('a[href="/settings/accounts"]').first()).toHaveCount(1);
  await expect(page.getByText('Test workspace · Use fictional records only',{exact:true})).toBeVisible();
  assert.deepEqual(errors,[]);
  await writeFile(join(directory,'result.json'),JSON.stringify({actualComponent:true,widths:[360,390,430,1440],noOverflow:true,moneyLinksAbsent:true,bookingToolsAvailable:true,testWorkspaceRetainsFullNavigation:true,productionAcceptance:false,physicalIPhoneAccepted:false},null,2)+'\n');
 }finally{
  await browser?.close();
  if(server)await new Promise(resolve=>server.close(resolve));
 }
});
