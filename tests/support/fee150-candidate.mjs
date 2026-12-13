import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export const fee150Parts=Object.freeze([
  "planning/proposals/20270503170000_fee_identity_attribution.sql",
  "planning/proposals/20270503173000_fee_attribution_recovery.sql",
  "planning/proposals/20270503180000_money_account_fee_storage.sql",
  "planning/proposals/20270503181000_money_account_fee_posting.sql",
  "planning/proposals/20270503182000_money_account_fee_command.sql",
  "planning/proposals/20270503183000_money_account_fee_recovery.sql",
  "planning/proposals/20270503184000_embedded_fee_identity_gate.sql",
  "planning/proposals/20270504170000_receipt_fee_storage.sql",
  "planning/proposals/20270504171000_receipt_fee_posting.sql",
  "planning/proposals/20270504172000_receipt_fee_command.sql",
  "planning/proposals/20270504173000_receipt_zero_net_evidence.sql",
  "planning/proposals/20270504180000_fee_source_vocabulary.sql",
  "planning/proposals/20270505170000_fee_report_history.sql",
  "planning/proposals/20270506170000_fee_journal_history.sql",
  "planning/proposals/20270506180000_fee_period_counts.sql",
  "planning/proposals/20270506190000_money_account_fee_workspace.sql",
  "planning/proposals/20270506200000_transfer_fee_options.sql",
  "planning/proposals/20270506210000_fee_finance_export_handoff.sql",
  "planning/proposals/20270506220000_fee_reference_review.sql",
  "planning/proposals/20270507170000_period_close_work_review.sql",
  "planning/proposals/20270507180000_period_close_work_disclosures.sql",
  "planning/proposals/20270507190000_period_close_outstanding_inventory.sql",
  "planning/proposals/20270507200000_period_close_balance_reviews.sql"
]);
export async function fee150Candidate(sandbox){
 const directory=await sandbox.prefix(149),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8'));assert.equal(registry.migrations.length,149);
 const bytes=Buffer.from((await Promise.all(fee150Parts.map(path=>readFile(path,'utf8')))).join('\nRESET ROLE;\n')),file='20270503185000_money_account_fees.sql',sha256=createHash('sha256').update(bytes).digest('hex');
 registry.migrations.push({version:'20270503185000',file,sha256});await writeFile(join(directory,'supabase/migrations',file),bytes,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
 return{directory,registry,bytes,sha256,paths:fee150Parts};
}

export async function fee150Registered(sandbox){
 const directory=await sandbox.prefix(150),registryBytes=await readFile('tests/support/registered150-migration-checksums.json'),registry=JSON.parse(registryBytes);assert.equal(registry.migrations.length,150);
 const last=registry.migrations.at(-1),bytes=await readFile('supabase/migrations/'+last.file),sha256=createHash('sha256').update(bytes).digest('hex');assert.equal(sha256,last.sha256);assert.equal(last.version,'20270503185000');
 assert.equal(createHash('sha256').update(Buffer.from((await Promise.all(fee150Parts.map(path=>readFile(path,'utf8')))).join('\nRESET ROLE;\n'))).digest('hex'),sha256);
 await writeFile(join(directory,'supabase/migration-checksums.json'),registryBytes);return {directory,registry,bytes,sha256,paths:fee150Parts};
}
