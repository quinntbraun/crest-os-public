import {statementCsv184RecoveryCatalog} from '../src/tooling/statement-csv184-catalog.ts';
import {settlementClose183RecoveryCatalog} from '../src/tooling/settlement-close183-catalog.ts';
import {physicalMoney182RecoveryCatalog} from '../src/tooling/physical-money182-catalog.ts';
import {reviewedBooks181RecoveryCatalog} from '../src/tooling/reviewed-books181-catalog.ts';
import {fieldService180RecoveryCatalog} from '../src/tooling/field-service180-catalog.ts';
import {checkedReports179RecoveryCatalog} from '../src/tooling/checked-reports179-catalog.ts';
import {operations178RecoveryCatalog} from '../src/tooling/operations178-catalog.ts';
import {ownerOperations177RecoveryCatalog} from '../src/tooling/owner-operations177-catalog.ts';
import {resolutionReference176RecoveryCatalog} from '../src/tooling/resolution-reference176-catalog.ts';
import {currentClosingExport173RecoveryCatalog} from '../src/tooling/current-closing-export173-catalog.ts';
import {currentPeriodClosing172RecoveryCatalog} from '../src/tooling/current-period-closing172-catalog.ts';
import {currentPeriodClosing171RecoveryCatalog} from '../src/tooling/current-period-closing171-catalog.ts';
import {managedBackup169SourceProfile} from '../src/tooling/managed-backup169-catalog.ts';
import {currentBusinessExport170RecoveryCatalog} from '../src/tooling/current-business-export170-catalog.ts';
import {managedProvider168SourceProfile} from '../src/tooling/managed-provider168-catalog.ts';
import {ownerWorkspace167SourceProfile} from '../src/tooling/owner-workspace167-catalog.ts';
import {ownerMoney156SourceProfile} from '../src/tooling/owner-money156-catalog.ts';
import {ownerMoney155SourceProfile} from '../src/tooling/owner-money155-catalog.ts';
import {readFile} from 'node:fs/promises';
import {readRecoveryCaptureRegistry} from '../src/tooling/recovery-capture-registry.ts';
import {ownerMoney154SourceProfile} from '../src/tooling/owner-money154-catalog.ts';

// Historical previews retain their original ranges. Later document launches must
// identify a reviewed registered release, rather than accepting every larger count.
export async function syntheticDocumentSourceSupported(version,minimum){
 if(!Number.isSafeInteger(version)||!Number.isSafeInteger(minimum)||minimum<49||minimum>121)return false;
 if(version>=minimum&&version<=121)return true;
 const profile=[statementCsv184RecoveryCatalog,settlementClose183RecoveryCatalog,physicalMoney182RecoveryCatalog,reviewedBooks181RecoveryCatalog,fieldService180RecoveryCatalog,checkedReports179RecoveryCatalog,operations178RecoveryCatalog,ownerOperations177RecoveryCatalog,resolutionReference176RecoveryCatalog,
  currentClosingExport173RecoveryCatalog,currentPeriodClosing172RecoveryCatalog,currentPeriodClosing171RecoveryCatalog,
  currentBusinessExport170RecoveryCatalog,managedBackup169SourceProfile,managedProvider168SourceProfile,ownerWorkspace167SourceProfile,
  ownerMoney156SourceProfile,ownerMoney155SourceProfile,ownerMoney154SourceProfile].find(p=>p.sourceSchemaVersion===version);
 if(!profile?.registered)return false;
 try{
  const bytes=await readFile(new URL('../supabase/migration-checksums.json',import.meta.url));
  const source=readRecoveryCaptureRegistry(bytes);
  return source.sourceSchemaVersion===version&&source.registrySha256===profile.migrationRegistrySha256;
 }catch{return false;}
}

