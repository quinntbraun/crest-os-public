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
 const profile=version===176?resolutionReference176RecoveryCatalog:version===173?currentClosingExport173RecoveryCatalog:version===172?currentPeriodClosing172RecoveryCatalog:version===171?currentPeriodClosing171RecoveryCatalog:version===170?currentBusinessExport170RecoveryCatalog:version===169?managedBackup169SourceProfile:version===168?managedProvider168SourceProfile:version===167?ownerWorkspace167SourceProfile:version===156?ownerMoney156SourceProfile:version===155?ownerMoney155SourceProfile:version===154?ownerMoney154SourceProfile:null;
 if(!profile?.registered)return false;
 try{
  const bytes=await readFile(new URL('../supabase/migration-checksums.json',import.meta.url));
  const source=readRecoveryCaptureRegistry(bytes);
  return source.sourceSchemaVersion===version&&source.registrySha256===profile.migrationRegistrySha256;
 }catch{return false;}
}

