import assert from 'node:assert/strict';
import {join} from 'node:path';

// P18 requires360 CSS pixels;390px browser journeys alone do not prove it.
export async function verifyCorrectionPhoneLayout176({page,directory,name,action}){
 const original=page.viewportSize();assert(original);
 if(original.width>650)return;
 try{
  await page.setViewportSize({width:360,height:original.height});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Correction review must fit the minimum supported phone width');
  for(const label of [action,'Back to correction details']){
   const button=page.getByRole('button',{name:label,exact:true});await button.scrollIntoViewIfNeeded();
   const box=await button.boundingBox();assert(box&&box.width>=44&&box.height>=44&&box.x>=0&&box.x+box.width<=360&&box.y>=0&&box.y+box.height<=original.height,'Correction actions must remain reachable44px touch targets');
  }
  await page.screenshot({path:join(directory,name+'-correction-review-360.png'),fullPage:true});
 }finally{await page.setViewportSize(original);}
}
