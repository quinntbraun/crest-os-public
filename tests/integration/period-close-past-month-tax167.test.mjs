import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {seedCloseTaxPostings167} from '../support/period-close-tax-postings167.mjs';
import {seedCloseTaxSupplier167} from '../support/period-close-tax-supplier167.mjs';
import {exerciseTaxClassifications167} from '../support/period-close-tax-classifications167.mjs';
import {captureCustodyIntervalReviewRows165} from '../../src/security/current-business-source.ts';
import {exerciseCustodyInterval165Formats} from '../support/owner-custody-interval165-formats.mjs';
test('elapsed-month tax review keeps original classifications nonwaivable after balance review and exports normal166 records',{timeout:240000},async()=>{
 await exerciseExternalMatchHttp159({onlyTaxClassifications167:async context=>{
 const {sandbox,target,admin,finance,web,owner}=context,directory='.local/past-month-tax167-'+randomUUID();await mkdir(directory);const requestedOn=(await admin.query('SELECT (starts_on+14)::text AS day FROM crest.accounting_periods WHERE business_id=$1 AND through_on<current_date ORDER BY starts_on LIMIT 1',[owner.business])).rows[0]?.day;assert(requestedOn);const fixture=await seedCloseTaxPostings167({admin,web,finance,owner,costOn:requestedOn}),supplier=await seedCloseTaxSupplier167({sandbox,target,admin,finance,owner,directory,requestedOn});
 const period=(await admin.query('SELECT id,starts_on::text,through_on::text,time_zone FROM crest.accounting_periods WHERE business_id=$1 AND starts_on<=$2 AND through_on>=$2',[owner.business,requestedOn])).rows[0],binding={businessId:owner.business,periodId:period.id,generation:'0',state:'open',startsOn:period.starts_on,throughOn:period.through_on,timeZone:period.time_zone};assert(fixture.requestedOn>period.through_on);
 const ledger=async()=>(await admin.query("SELECT encode(sha256(convert_to(jsonb_build_array((SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM crest.journal_lines t WHERE business_id=$1),(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM crest.financial_events t WHERE business_id=$1),(SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM crest.atomic_finance_groups t WHERE business_id=$1))::text,'UTF8')),'hex') AS digest",[owner.business])).rows[0].digest,before=await ledger();
 const tax=await exerciseTaxClassifications167({context,sandbox,admin,finance,owner,directory,binding,requestedOn,standalone:true,elapsedMonth:true});assert.equal(tax.pastMonthTaxClosingNative,true);assert.equal(await ledger(),before);
 await admin.query('DROP FUNCTION crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)');
 const client=await sandbox.connect(target);let rows;try{await client.query('SET ROLE crest_export');await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');rows=await captureCustodyIntervalReviewRows165(owner.business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{});}finally{await client.query('ROLLBACK');await client.end();}
 const formats=await exerciseCustodyInterval165Formats(rows,{directory,sourceSchemaVersion:166,admin,connectNeutral:async()=>sandbox.connect(await sandbox.database()),downloadHttp:()=>context.downloadRegisteredFinance(166)});assert.equal(await ledger(),before);
 const proof={tax,supplier,formats,ledgerUnchanged:true,heldReadRemovedBeforeNormal166Exports:true,fullHeld167Release:false,pastMonthTaxClosingNative:true,realUseReady:false};await writeFile(directory+'/past-month-tax-source-proof.json',JSON.stringify(proof,null,2)+'\n');return {directory,...proof};
 }});
});
