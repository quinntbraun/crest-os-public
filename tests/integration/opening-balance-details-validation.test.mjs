// Actual PostgreSQL validation of all thirteen evidence shapes. This deliberately
// does not claim authority resolution, save commands, source adoption or posting.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {normalizeOpeningBalanceDetails,openingBalanceDetailKinds} from '../../src/bookkeeping/opening-balance-details-contract.ts';
import {fixture,doc,boundary} from '../support/opening-balance-details-fixture.mjs';
const prepared=f=>normalizeOpeningBalanceDetails(f.input,boundary,f.accounts);
test('held PostgreSQL detail validator checks every source class, exact temporal/fee arithmetic and explicit review metadata',{timeout:180000},async()=>{
 const sandbox=await migrationSandbox();
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  assert.equal((await sandbox.apply(target,await sandbox.prefix(142))).history.length,142);
  for(const file of ['20270219180000_opening_balance_details_storage.sql','20270220180000_opening_balance_details_integrity.sql','20270221180000_opening_balance_details_validation.sql']) await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/'+file,import.meta.url),'utf8'));
  const validate=body=>admin.query('SELECT crest_private.validate_opening_balance_details($1::jsonb)',[JSON.stringify(body)]);
  await validate(prepared(fixture()));
  for(const kind of openingBalanceDetailKinds){
   for(const change of [d=>{delete d[Object.keys(d)[0]];},d=>{d.unexpected='Rejected';},d=>{d[Object.keys(d)[0]]=null;}]){
    const bad=structuredClone(prepared(fixture()));change(bad.items.find(i=>i.kind===kind).detail);
    await assert.rejects(validate(bad),/OPENING_BALANCE_DETAILS_REVIEW_REQUIRED/);
   }
  }
  for(const mutate of [
   b=>{b.items[1].detail.countedAt='2026-06-01T00:00:00.000001Z';},
   b=>{b.items[1].detail.countedAt='2026-02-30T00:00:00.000000Z';},
   b=>{b.items[1].detail.countedAt='2026-05-31T23:59:59.9999999Z';},
   b=>{b.items[2].detail.receivedAt=boundary.cutoverAt;},
   b=>{b.items[3].detail.originalCents='1001';},
   b=>{b.items[5].detail.profileVersion=null;},
   b=>{b.items[10].detail.originalCents='99';},
   b=>{b.reviews[0].state='verified_zero';},
   b=>{b.reviews[1]=b.reviews[0];},
   b=>{b.totals.cash.amountCents='1';},
   b=>{b.unresolvedKinds=['cash'];},
   b=>{b.completeOpening=true;},
   b=>{b.items[1].amountCents='-1';},
   b=>{b.items[1].amountCents='9223372036854775808';},
  ]){const bad=structuredClone(prepared(fixture()));mutate(bad);await assert.rejects(validate(bad),/OPENING_BALANCE_DETAILS_REVIEW_REQUIRED/);}
  const f=fixture();f.input.items[0].amountCents='-9007199254740993';
  f.input.items[2].detail.datedOn='2026-06-02';
  Object.assign(f.input.items[5].detail,{profileId:null,profileVersion:null,classificationEvidence:null});
  f.input.items[8].detail.classificationEvidence=null;f.input.items[10].detail.benefitThrough='2026-05-31';
  const flagged=prepared(f);assert.equal(flagged.warnings.length,5);await validate(flagged);
  const omitted=structuredClone(flagged);omitted.warnings=[];await assert.rejects(validate(omitted),/OPENING_BALANCE_DETAILS_REVIEW_REQUIRED/);
  const fee={reference:'Retained fee A',occurredAt:'2026-05-31T23:59:59.999999Z',amountCents:'30',evidence:doc};
  const withFee=fixture();withFee.input.items[3].amountCents='670';withFee.input.items[3].detail.feesBeforeCutover=[fee];
  await validate(prepared(withFee));
  for(const fees of [[fee,fee],[{...fee,occurredAt:boundary.cutoverAt}],[{...fee,evidence:null}],[{...fee,amountCents:'0'}]]){
   const bad=structuredClone(prepared(withFee));bad.items[3].detail.feesBeforeCutover=fees;await assert.rejects(validate(bad),/OPENING_BALANCE_DETAILS_REVIEW_REQUIRED/);
  }
  const empty=fixture();empty.input.items=[];empty.input.reviews=empty.input.reviews.map(r=>({...r,state:'unknown',evidence:null}));
  await validate(prepared(empty));empty.input.reviews=empty.input.reviews.map(r=>({...r,state:'verified_zero',evidence:doc}));await validate(prepared(empty));
  assert.equal((await admin.query("SELECT has_table_privilege('crest_finance_account_owner','crest.opening_balance_details_schedule_revisions','INSERT') AS allowed")).rows[0].allowed,false);
  assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview','crest_private.validate_opening_balance_details(jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.opening_balance_details_schedule_revisions')).rows[0].count,0);
 }finally{await sandbox.close();}
});
