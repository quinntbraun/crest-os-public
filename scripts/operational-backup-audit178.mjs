import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

// Retain the reviewed append-only role, table and reconciliation contract.
// The whole migration's 177 predecessor check runs before this fragment.
export async function operationalBackupAudit() {
  const proposal=await readFile(new URL('../planning/proposals/operational-backup-audit.sql',import.meta.url),'utf8');
  assert.equal(createHash('sha256').update(proposal).digest('hex'),'a9999917668fba30ae07f7b5cb9670dab30b377238d9b0156ae7951c1a60b1d9');
  const start=proposal.indexOf('DO $backup_audit_roles$');
  assert(start>0);
  const body=proposal.slice(start);
  const additions=await readFile(new URL('../planning/proposals/recovery_status178.sql',import.meta.url),'utf8');
  return 'RESET ROLE;\nSET LOCAL search_path=pg_catalog;\n'+body+'\n'+additions;
}
