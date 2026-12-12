import {exerciseManualCapitalRecognition176} from './manual-capital-recognition-browser176.mjs';
import {exerciseUnclassifiedCapitalCorrection176} from './unclassified-capital-correction-browser176.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export async function exerciseUnclassifiedCapital176({page,reference,original,name,directory,counts,before,classificationDropCount,height,prepareAccess,prepareCorrectionAccess,correct=false,recognize=false}){
 let last=before;
 for(const {kind,smallTax} of (recognize?[{kind:name==='chromium'?'fixed_asset':'prepaid',smallTax:false}]:[{kind:'fixed_asset',smallTax:false},{kind:'prepaid',smallTax:false},...(correct&&name==='webkit'?[{kind:'prepaid',smallTax:true}]:[])])){
  await (smallTax?prepareCorrectionAccess:prepareAccess)();const load=page.getByRole('button',{name:'Load recorded withdrawals',exact:true});if(await load.count())await load.click();await page.getByRole('button',{name:'View history for '+reference,exact:true}).click();
  await page.getByLabel('Explain this withdrawal',{exact:true}).selectOption(kind);
  const label=kind==='fixed_asset'?'equipment cost':'prepaid cost',gross=kind==='fixed_asset'?(correct?'12.34':'1.50'):'2.10',cents=kind==='fixed_asset'?(correct?1234n:150n):210n;
  await expect(page.getByRole('heading',{name:'Record '+label,exact:true})).toBeVisible();
  await page.getByLabel('Approved book basis including purchase tax ($)',{exact:true}).fill(gross);await page.getByLabel('Classification date',{exact:true}).fill(original.actualOn);
  await page.getByLabel('Purchase date',{exact:true}).fill(original.actualOn);await page.getByLabel('What did you buy for the business?',{exact:true}).fill('Synthetic '+label+' from the recorded withdrawal');await page.getByLabel('Vendor',{exact:true}).fill('Synthetic capital supplier');
  await page.getByLabel('Purchase tax treatment',{exact:true}).selectOption(kind==='fixed_asset'||smallTax?'verified_nonrecoverable':'none');
  if(kind==='fixed_asset'||smallTax){await page.getByLabel('Purchase tax included in total ($)',{exact:true}).fill('0.10');await page.getByRole('checkbox',{name:'I verified this tax is nonrecoverable and is already included in the expense total.',exact:true}).check();}
  if(recognize&&kind==='fixed_asset')await page.getByLabel('Placed in service',{exact:true}).fill(original.actualOn);
  const title=kind==='fixed_asset'?'Synthetic reviewed washer':'Synthetic future coverage';await page.getByLabel(kind==='fixed_asset'?'Equipment name':'Prepaid cost name',{exact:true}).fill(title);await page.getByLabel(kind==='fixed_asset'?'Equipment category':'Benefit category',{exact:true}).fill('Synthetic approved category');
  const policy='Synthetic reviewed basis policy '+name;await page.getByLabel('Approved book policy or adviser reference',{exact:true}).fill(policy);
  const file={name:'synthetic-reviewed-'+kind+'.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic ownership, business use and approved cost basis '+name)};
  await page.getByLabel('Supporting file',{exact:true}).setInputFiles(file);
  if(kind==='fixed_asset')await page.getByRole('checkbox',{name:'The supporting file documents ownership, business use, and the approved book basis and policy.',exact:true}).check();
  else{
   await page.getByLabel('Benefit starts on',{exact:true}).fill(original.actualOn);const through=new Date(original.actualOn+'T12:00:00Z');through.setUTCDate(through.getUTCDate()+60);await page.getByLabel('Benefit ends on',{exact:true}).fill(through.toISOString().slice(0,10));
   for(const [label,suffix]of [['Ownership evidence','ownership'],['Business-use evidence','business'],['Approved basis and policy evidence','approval']])await page.getByLabel(label,{exact:true}).setInputFiles({name:'synthetic-'+suffix+'.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic distinct '+suffix+' evidence '+name)});
  }
  await page.getByLabel('Why is this an asset or prepaid cost?',{exact:true}).fill('Synthetic owner reviewed the basis and future benefit under the explicit policy');
  if(kind==='fixed_asset'){
   await page.getByLabel('Reviewed residual value ($)',{exact:true}).fill(correct?'12.35':'1.51');await page.getByRole('button',{name:'Review '+label,exact:true}).click();await expect(page.getByLabel('Reviewed residual value ($)',{exact:true})).toBeFocused();assert.deepEqual(await counts(),last);await page.getByLabel('Reviewed residual value ($)',{exact:true}).fill('');
  }
  await page.getByRole('button',{name:'Review '+label,exact:true}).click();await expect(page.getByRole('heading',{name:'Review '+label,exact:true})).toBeFocused();await expect(page.getByRole('button',{name:'Record '+label,exact:true})).toBeDisabled();
  await expect(page.getByText(policy,{exact:true})).toBeVisible();if(kind==='fixed_asset')await expect(page.getByText('Depreciation not assessed/recorded. Book cost is not a verified carrying value.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Back to '+(kind==='prepaid'?'prepaid':'equipment')+' details',exact:true}).click();await expect(page.getByLabel('Approved book basis including purchase tax ($)',{exact:true})).toBeFocused();await expect(page.getByLabel(kind==='fixed_asset'?'Equipment name':'Prepaid cost name',{exact:true})).toHaveValue(title);assert.equal(await page.getByLabel('Supporting file',{exact:true}).evaluate(input=>input.files?.[0]?.name),file.name);
  await page.getByRole('button',{name:'Review '+label,exact:true}).click();await expect(page.getByRole('heading',{name:'Review '+label,exact:true})).toBeFocused();assert.deepEqual(await counts(),last);
  assert.deepEqual((await new AxeBuilder({page}).analyze()).violations.map(value=>value.id),[]);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:join(directory,name+'-'+kind+'-review.png'),fullPage:true});
  const save=page.getByRole('button',{name:'Record '+label,exact:true});await save.scrollIntoViewIfNeeded();const box=await save.boundingBox();assert(box&&box.y>=0&&box.y+box.height<=height);await page.screenshot({path:join(directory,name+'-'+kind+'-actions.png'),fullPage:false});
  await page.getByRole('checkbox',{name:'I verified the business purpose, approved basis, policy, evidence and cost dates. This does not record another payment.',exact:true}).check();const lost=classificationDropCount();await save.click();await expect(page.getByText('The result is not confirmed. Check the original classification below before recording anything else.',{exact:true})).toBeVisible();
  const after=await counts();assert.equal(after.events,last.events+1);assert.equal(after.movements,last.movements);assert.equal(BigInt(after.debits)-BigInt(last.debits),cents);assert.equal(BigInt(after.credits)-BigInt(last.credits),cents);assert.equal(classificationDropCount(),lost+1);
  const pending=await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-resolution.pending-reference.v1'));assert(pending);assert.equal(JSON.parse(pending).original.commandType,'finance.unclassified_outflow.capital');for(const value of [policy,title,'schedule','approvedBasisCents','cost','evidence',file.name])assert(!pending.includes(value));
  await page.reload();await page.getByRole('button',{name:'Load accounts',exact:true}).click();await expect(page.getByRole('heading',{name:'Check interrupted classification',exact:true})).toBeVisible();await page.getByRole('button',{name:'Check classification result',exact:true}).click();await expect(page.getByText('The original classification was recorded. No replacement was submitted.',{exact:true})).toBeVisible();assert.equal(await page.evaluate(()=>sessionStorage.getItem('crest.unclassified-resolution.pending-reference.v1')),null);assert.deepEqual(await counts(),after);last=after;if(recognize)last=await exerciseManualCapitalRecognition176({page,reference,original,name,directory,counts,before:last,classificationDropCount,height,prepareAccess:prepareCorrectionAccess,kind,originId:JSON.parse(pending).original.reference.resolutionId});if(correct)last=await exerciseUnclassifiedCapitalCorrection176({page,reference,original,name,directory,counts,before:last,classificationDropCount,height,prepareAccess:smallTax?prepareCorrectionAccess:prepareAccess,kind,smallTax,targetResolutionId:JSON.parse(pending).original.reference.resolutionId});
 }
 return last;
}
