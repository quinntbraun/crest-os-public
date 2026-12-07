import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {test} from 'node:test';
import {chromium,webkit} from '@playwright/test';
import {clickJsonResponse} from '../support/click-json-response.mjs';
import {clickBufferedJsonResponse} from '../support/click-buffered-json-response.mjs';

async function fixture(run,options={}){
 const received=[],body={state:'committed',receipt:'original',padding:'x'.repeat(65536)};
 const server=createServer(async(req,res)=>{
  if(req.url==='/save'){
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   received.push({method:req.method,headers:req.headers,body:Buffer.concat(chunks).toString()});
   if(options.disconnect){req.socket.destroy();return;}
   res.writeHead(options.status??200,{'content-type':'application/json','cache-control':'no-store'});res.end(options.invalidJson?'invalid-json':JSON.stringify(body));
  }else{res.writeHead(200,{'content-type':'text/html'});res.end(`<button onclick="fetch('/save',{method:'POST',headers:{'content-type':'application/json','x-crest-edit-binding':'synthetic-binding'},body:JSON.stringify({reference:'original-reference'})}).then(r=>r.json()).then(()=>document.querySelector('output').textContent='Saved')">Save</button><output></output>`);}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{await run({origin:'http://127.0.0.1:'+server.address().port,received,body});}
 finally{await new Promise(resolve=>server.close(resolve));}
}

for(const [name,options,check] of [
 ['server refusal',{status:403},async operation=>assert.equal((await operation()).response.status(),403)],
 ['invalid JSON',{invalidJson:true},async operation=>assert.rejects(operation,SyntaxError)],
 ['lost acknowledgement',{disconnect:true},async operation=>assert.rejects(operation,/socket|closed|reset/i)],
]){
 test(name+' remains a failure or refusal with no repeated save',async()=>fixture(async({origin,received})=>{
  const browser=await chromium.launch();
  try{
   const page=await browser.newPage();await page.goto(origin);
   await check(()=>clickBufferedJsonResponse(page,origin+'/save',()=>page.getByRole('button').click()));
   assert.equal(received.length,1);
  }finally{await browser.close();}
 },options));
}

test('a failed click propagates and removes only its own interception',async()=>fixture(async({origin,received})=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();await page.goto(origin);const error=Error('Synthetic click failure');
  let otherReads=0;await page.route(origin+'/untouched',async route=>{otherReads++;await route.continue();});
  await assert.rejects(()=>clickBufferedJsonResponse(page,origin+'/save',()=>{throw error;}),value=>value===error);
  assert.equal(received.length,0);
  await page.evaluate(()=>fetch('/untouched'));assert.equal(otherReads,1);
  const done=page.waitForResponse(r=>r.url()===origin+'/save');await page.getByRole('button').click();
  await (await done).finished();assert.equal(received.length,1);
  await assert.rejects(()=>clickBufferedJsonResponse(page,'https://other.invalid/save',()=>{}),/Same-origin/);
 }finally{await browser.close();}
}));

test('real Chromium discards the body when observation follows navigation',async()=>fixture(async({origin,received})=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage();await page.goto(origin);
  // Delay observation across a real navigation; keep the actual browser response.
  const delayed={waitForResponse:async predicate=>{
   const response=await page.waitForResponse(predicate);await response.finished();
   await page.goto(origin+'/next');return response;
  }};
  await assert.rejects(()=>clickJsonResponse(delayed,r=>r.url()===origin+'/save',()=>page.getByRole('button').click()),/evicted|No data found|not available/i);
  assert.equal(received.length,1);
 }finally{await browser.close();}
}));

for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 test(name+' buffers the one genuine POST and preserves cookies, binding, body and server reply',async()=>fixture(async({origin,received,body})=>{
  const browser=await engine.launch();
  try{
   const context=await browser.newContext();await context.addCookies([{name:'session',value:'synthetic-session',url:origin}]);
   const page=await context.newPage();await page.goto(origin);
   const result=await clickBufferedJsonResponse(page,origin+'/save',async()=>{
    await page.getByRole('button').click();await page.getByText('Saved',{exact:true}).waitFor();
    await page.goto(origin+'/next');
   });
   assert.deepEqual(result.body,body);assert.equal(result.response.status(),200);
   assert.deepEqual(result.response.request().postDataJSON(),{reference:'original-reference'});
   assert.equal(result.response.request().headers()['x-crest-edit-binding'],'synthetic-binding');
   assert.equal(received.length,1);assert.equal(received[0].method,'POST');
   assert.equal(received[0].headers.cookie,'session=synthetic-session');
   assert.equal(received[0].headers['x-crest-edit-binding'],'synthetic-binding');
   assert.deepEqual(JSON.parse(received[0].body),{reference:'original-reference'});
   // Removing our handler leaves subsequent requests on their ordinary network path.
   const next=page.waitForResponse(r=>r.url()===origin+'/save');
   await page.getByRole('button').click();await (await next).finished();
   assert.equal(received.length,2);
  }finally{await browser.close();}
 }));
}
