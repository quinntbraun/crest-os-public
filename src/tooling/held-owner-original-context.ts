import {verifiedOwnerWorkspace167PrivateCapture} from './operator-source-export.ts';
import {ownerWorkspace167SourceProfile} from './owner-workspace167-catalog.ts';
import {verifiedOwnerMoneyPrivateCapture} from './owner-money-private-source.ts';
import {ownerMoneyPrivateCandidateCatalog} from './owner-money-catalog.ts';
import {verifiedOwnerOpeningPrivateCapture} from './owner-opening-private-source.ts';
import {ownerOpeningPrivateCandidateCatalog} from './owner-opening-catalog.ts';
// Only a pinned private capture may authorize its exact original inventory.
import {verifiedOwnerCustodyPrivateCapture} from './owner-custody-private-source.ts';
import {verifiedOwnerFundingPrivateCapture} from './owner-funding-private-source.ts';
import {ownerCustodyPrivateCandidateCatalog} from './owner-custody-catalog.ts';
import {ownerFundingPrivateCandidateCatalog} from './owner-funding-catalog.ts';
import type {captureRecoveryOriginalInventory} from './recovery-original-inventory.ts';
import {periodClosing168OriginalContext} from './period-closing168-recovery.ts';
type Inventory=ReturnType<Awaited<ReturnType<typeof captureRecoveryOriginalInventory>>['forRecoveryTools']>;
export function verifiedHeldOwnerOriginalContext(value:unknown,inventory:Inventory,header:Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string;businessId:string}>){
 const kind=inventory.heldCandidate;
 if(kind==='periodClosing168'){
  const capture=periodClosing168OriginalContext(value);
  if(!capture||inventory!==capture.originals||inventory.snapshotId!==capture.snapshotId||header.sourceSchemaVersion!==167||header.migrationRegistrySha256!==ownerWorkspace167SourceProfile.migrationRegistrySha256||header.businessId!==capture.businessId)throw Error('HELD_ORIGINAL_CONTEXT_REQUIRED');
  return Object.freeze({kind:'periodClosing168' as const,capture});
 }
 // A staged167 archive is bound to the genuine canonical private snapshot;
 // this never grants normal registration or a completed recovery-run claim.
 if(kind===undefined&&header.sourceSchemaVersion===167){
  const capture=verifiedOwnerWorkspace167PrivateCapture(value);
  if(inventory!==capture.originals||header.migrationRegistrySha256!==ownerWorkspace167SourceProfile.migrationRegistrySha256||header.businessId!==capture.businessId||inventory.snapshotId!==capture.snapshot.id)throw Error('HELD_ORIGINAL_CONTEXT_REQUIRED');
  return Object.freeze({kind:'workspace167' as const,capture});
 }
 if(kind!=='ownerCustody'&&kind!=='ownerFunding'&&kind!=='ownerOpening'&&kind!=='ownerMoney')throw Error('HELD_ORIGINAL_CONTEXT_REQUIRED');
 const capture=kind==='ownerMoney'?verifiedOwnerMoneyPrivateCapture(value):kind==='ownerOpening'?verifiedOwnerOpeningPrivateCapture(value):kind==='ownerFunding'?verifiedOwnerFundingPrivateCapture(value):verifiedOwnerCustodyPrivateCapture(value),catalog=kind==='ownerMoney'?ownerMoneyPrivateCandidateCatalog:kind==='ownerOpening'?ownerOpeningPrivateCandidateCatalog:kind==='ownerFunding'?ownerFundingPrivateCandidateCatalog:ownerCustodyPrivateCandidateCatalog;
 if(inventory!==capture.originals||header.sourceSchemaVersion!==150||header.migrationRegistrySha256!==catalog.baseMigrationRegistrySha256||header.businessId!==capture.businessId)throw Error('HELD_ORIGINAL_CONTEXT_REQUIRED');
 return Object.freeze({kind,capture});
}
