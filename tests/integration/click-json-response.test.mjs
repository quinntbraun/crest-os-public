import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clickJsonResponse} from '../support/click-json-response.mjs';

function navigationFixture(){
 let receive,available=true,requests=0;
 const response={status:()=>200,json:async()=>{assert(available,'RESPONSE_DISCARDED_AFTER_NAVIGATION');return {state:'committed'};}};
 const page={waitForResponse:predicate=>new Promise(resolve=>{receive=()=>{assert(predicate(response));resolve(response);};})};
 const click=async()=>{requests++;receive();await Promise.resolve();await Promise.resolve();available=false;};
 return {page,click,response,count:()=>requests};
}
test('late response reading reproduces the navigation discard',async()=>{
 const f=navigationFixture(),done=f.page.waitForResponse(()=>true);await f.click();
 await assert.rejects(()=>done.then(response=>response.json()),/RESPONSE_DISCARDED_AFTER_NAVIGATION/);
 assert.equal(f.count(),1);
});
test('capture reads the original body before click completion without another request',async()=>{
 const f=navigationFixture(),result=await clickJsonResponse(f.page,response=>response.status()===200,f.click);
 assert.equal(result.response,f.response);assert.deepEqual(result.body,{state:'committed'});assert.equal(f.count(),1);
});
test('failed body reads remain failures',async()=>{
 const error=Error('BODY_READ_FAILED'),page={waitForResponse:async()=>({json:async()=>{throw error;}})};
 await assert.rejects(()=>clickJsonResponse(page,()=>true,async()=>{}),value=>value===error);
});
test('failed clicks remain failures',async()=>{
 const error=Error('CLICK_FAILED'),page={waitForResponse:async()=>({json:async()=>({})})};
 await assert.rejects(()=>clickJsonResponse(page,()=>true,async()=>{throw error;}),value=>value===error);
});
