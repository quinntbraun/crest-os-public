import assert from 'node:assert/strict';
import {readFile,mkdir,readdir,writeFile} from 'node:fs/promises';
import {spawn,execFileSync} from 'node:child_process';
import {browserGroups,browserGroupNames,browserGroupFiles,browserScenario,recordBrowserGroupNames,recordBrowserViews} from '../src/tooling/browser-groups.ts';

const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')),command=pkg.scripts['test:sign-in-browser'];
const plan=browserGroupNames.map(name=>({name,files:browserGroupFiles(command,name)}));
if(process.argv.length===3&&process.argv[2]==='--list'){
 console.log(JSON.stringify({groups:plan,totalFiles:Object.values(browserGroups).flat().length},null,2));
}else{
 assert.equal(process.argv.length,3);if(process.env.CI==='true')assert.equal(Number(process.env.CREST_BROWSER_JOB_TOTAL),plan.length,'Every browser matrix entry is required');
 // TAP emits each failure with its details as soon as the test finishes.
 const selected=process.argv[2],files=browserGroupFiles(command,selected),args=['--conditions=react-server','--test','--test-reporter=tap','--test-concurrency=1',...files];
 const scenario=browserScenario(selected),finance=recordBrowserGroupNames.includes(selected)||scenario!==undefined;
 console.log('REQUIRED_BROWSER_GROUP '+JSON.stringify({group:selected,files}));
 const env={...process.env,CREST_TEST_INVOICE_ACCESS_RECOVERY:selected==='records'?'1':'0',CREST_TEST_STATEMENT_MATCH_REVIEW:'0',CREST_TEST_STATEMENT_MATCH_DRAFTS:'0',CREST_TEST_SUPPLIER_BILL_DRAFTS:'0',CREST_TEST_RESTORED_TIP_EXPORT:'0',CREST_TEST_COLLECTION_FAILURE_GROUPED_RECREDIT_EXPORT:'0',CREST_TEST_COLLECTION_FAILURE_RECREDIT_EXPORT:'0',CREST_TEST_REFUND_TRANSFER_FEE_EXPORT:'0',CREST_TEST_DIRECT_RECEIPT_TIP_EXPORT:'0',CREST_TEST_REFUND_TRANSFER_EXPORT:'0',CREST_TEST_COLLECTION_FAILURE_EXPORT:'0',CREST_TEST_PAYMENT_CORRECTIONS:finance?'1':'0',
   CREST_TEST_FUND_APPLICATIONS:finance?'1':'0',CREST_TEST_HELD_TIPS:finance?'1':'0',CREST_TEST_INVOICE_CREDITS:finance?'1':'0',CREST_TEST_PAID_INVOICE_CREDITS:finance?'1':'0',CREST_TEST_SERVICE_REFUNDS:finance?'1':'0',CREST_TEST_RECEIVABLE_AGING:finance?'1':'0',CREST_TEST_CUSTOMER_FUNDS_REPORT:finance?'1':'0',CREST_TEST_EXCESS_RECEIPTS:'0',CREST_TEST_RECEIPT_FUNDS_APPLICATION:'0',CREST_TEST_EXCESS_RETURN_EXPORT:'0',CREST_TEST_TIP_RETURN_EXPORT:'0',CREST_TEST_POSTED_FINANCE_EXPORT:finance?'1':'0',...scenario};
 const run=(testArgs,testEnv)=>{
  const child=spawn(process.execPath,testArgs,{stdio:'inherit',windowsHide:true,env:testEnv});
  return new Promise(resolve=>{child.once('error',()=>resolve({code:1,signal:null}));child.once('close',(code,signal)=>resolve({code,signal}));});
 };
 let result=await run(args,env);
 if(result.code===0&&selected==='opening-worksheet'){
  result=await run(['--conditions=react-server','--test','--test-reporter=tap','--test-concurrency=1','tests/integration/opening-journal145-http-auth.test.mjs'],{...env,CREST_TEST_OPENING_LIVE_BROWSER:'1'});
 }
 let screenshots=[];
 try {
  screenshots=(await readdir('.local/review')).filter(name=>/^(settings|workspace|home|quote|amendment|appointment|field|completion|mileage|travel|finance|task-entry|export-files|export-center|current-original-zip)-.*\.png$/.test(name)).sort();
 } catch(error) {
  if(error.code!=='ENOENT')throw error;
 }
 const needsScreenshots=['commercial','amendments','schedule','field','custody',...recordBrowserGroupNames,'statement-staging'].includes(selected)||scenario!==undefined;
 const requiredViewsByGroup={
  ...recordBrowserViews,
  'receipt-funds':['finance-invoice-issue-product','finance-direct-receipt','finance-apply-received-funds'],
  'payment-recovery':['finance-excess-receipt','finance-excess-return','finance-tip-return','finance-collection-failure','finance-refund-transfer',
   'finance-direct-tip','finance-refund-transfer-fee','finance-collection-recredit','finance-grouped-recredit','finance-posted-export'],
  'restored-tip':['finance-restored-tip'],
  'opening-worksheet':['finance-opening-worksheet'],
  'opening-receivables':['finance-opening-worksheet','finance-opening-receivables'],
  'income-statement':['finance-income-statement'],
  'statement-staging':['finance-statement-staging'],
  'statement-matching':['finance-statement-staging','finance-statement-matching'],
  field:['field-departure','field-pause','completion-editor','completion-saved','mileage-form','mileage-split','mileage-saved','field-cancellation','field-work-time','field-work-boundary','mileage-departure-correction','completion-outcome','completion-history','field-maintenance-history','completion-invoice-preparation','completion-invoice-draft'],
  custody:['field-dropoff-intake','field-dropoff-work','field-dropoff-cancellation','field-dropoff-completion',
   'field-dropoff-collections','field-dropoff-history','field-dropoff-policy-revision',
   'field-pickup-policy','field-pickup-departure','field-pickup-collection','field-pickup-photo',
   'field-pickup-worksite','field-pickup-start-work','field-pickup-return-travel','field-pickup-return-handoff',
   'field-pickup-return-failed','field-pickup-return-queue']
 };
 const requiredViews=requiredViewsByGroup[selected]??[];
 const requiredScreenshots=requiredViews.flatMap(view=>['chromium','webkit'].flatMap(engine=>
  [360,390,768,1440].map(width=>`${view}-${engine}-${width}.png`)));
 if(selected==='records')for(const view of ['settings-calendar-default-disclosure','settings-calendar-disclosure'])
  for(const width of [360,390,768,1440])requiredScreenshots.push(view+'-chromium-'+width+'.png');
 const entryReports=[];
 if(selected==='workspace-layout'){
  const kinds=['booking','work','completion','interruption','cancellation','mileage','work-time'];
  for(const engine of ['chromium','webkit']){
   for(const kind of kinds)for(const width of [320,1440])for(const text of [16,32])requiredScreenshots.push('task-entry-'+kind+'-'+engine+'-'+width+'-'+text+'.png');
   try{
    const report=JSON.parse(await readFile('.local/review/task-entry-observations-'+engine+'.json','utf8'));
    const expected=kinds.flatMap(kind=>[320,390,768,1100,1440,1920].flatMap(width=>[1,2].map(scale=>kind+'/'+width+'/'+scale)));
    const rows=report.observations,keys=new Set(rows.map(row=>row.kind+'/'+row.width+'/'+row.textScale));
    const valid=rows.length===84&&keys.size===84&&expected.every(key=>keys.has(key))&&report.findings.length===0&&rows.every(row=>!row.overflow&&row.actionFits&&row.target&&row.axe.length===0&&(row.expectedColumns?row.columns:row.stacked));
    entryReports.push({engine,observations:rows.length,valid});
   }catch{entryReports.push({engine,valid:false});}
  }
 }
 if(selected==='records')for(const task of ['invoice-preparation','invoice-drafts','invoice-tax','invoice-exemption','invoice-mapping','invoice-pending'])for(const engine of ['chromium','webkit'])for(const width of [390,1440])requiredScreenshots.push('finance-payment-denied-'+task+'-'+engine+'-'+width+'.png');
 const missingScreenshots=requiredScreenshots.filter(name=>!screenshots.includes(name));
 const passed=result.code===0&&result.signal===null&&(!needsScreenshots||screenshots.length>0)&&missingScreenshots.length===0&&entryReports.every(report=>report.valid);
 await mkdir('.local/ci-browser',{recursive:true});await writeFile('.local/ci-browser/'+selected+'.json',JSON.stringify({schemaVersion:1,sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),group:selected,files,args,...(scenario?{scenario}:{}),childExitCode:result.code,childSignal:result.signal,screenshots,screenshotsRequired:needsScreenshots,passed},null,2)+'\n',{flag:'wx'});
 if(!passed){
  if(entryReports.some(report=>!report.valid))console.error('MISSING_OR_FAILED_TASK_ENTRY_OBSERVATIONS '+JSON.stringify(entryReports));
  if(missingScreenshots.length)console.error('MISSING_REQUIRED_SCREENSHOTS '+JSON.stringify(missingScreenshots));
  console.error('REQUIRED_BROWSER_GROUP_FAILED');process.exitCode=typeof result.code==='number'&&result.code!==0?result.code:1;
 }
}
