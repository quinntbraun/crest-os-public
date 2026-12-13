import assert from 'node:assert/strict';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';

// Dedicated client is closed by the lease. No new role or temporary grant.
export async function captureOwnerActualReturnRecoveryControls(client,business,registered=false){
 await client.query('SET ROLE crest_backup_reader');
 const result=await withRecoveryBackupLease(client,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
  const captured=await captureRecoveryFinancialControls(snapshot,signal,registered?undefined:'ownerActualReturn');return captured.forRecoveryTools();
 }));
 const evidence=result.value,consistency=evidence.ownerActualReturnSourceConsistency;
 assert.equal(evidence.journalBalanced,true);assert.equal(evidence.journalDebitCents,evidence.journalCreditCents);assert.equal(evidence.fullBusinessReconciliationVerified,false);assert.equal(evidence.completeBackup,false);
 assert.equal(consistency.businesses,1);const proof=consistency.proofs.find(row=>row.businessId===business);assert(proof);assert.equal(proof.actualReceipts.actualReceipts,2);assert.equal(proof.ownerCapacity.funding.availableContributionCents,'5');assert.equal(proof.ownerCapacity.custodyAvailableCents,'99');assert.equal(proof.ownerCapacity.journalControlBalancesMatched,true);
 const {snapshotId,...stable}=evidence;assert(snapshotId);return stable;
}
