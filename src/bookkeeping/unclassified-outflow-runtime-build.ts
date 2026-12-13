import {statementCsv184SourceProfile} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183SourceProfile} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182SourceProfile} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181SourceProfile} from '../tooling/reviewed-books181-identity.ts';
import {fieldService180SourceProfile} from '../tooling/field-service180-identity.ts';
import {checkedReports179SourceProfile} from '../tooling/checked-reports179-identity.ts';
import {operations178SourceProfile} from '../tooling/operations178-identity.ts';
import { ownerOperations177SourceProfile } from '../tooling/owner-operations177-identity.ts';
import {resolutionReference176SourceProfile} from '../tooling/resolution-reference176-identity.ts';
import {unclassified174SourceProfile} from '../tooling/unclassified174-identity.ts';
import {currentAccounting175SourceProfile} from '../tooling/current-accounting175-identity.ts';

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredUnclassifiedOutflowRuntimeBuild(build:Build):boolean{
 const profile=build?.sourceSchemaVersion===184?statementCsv184SourceProfile:
 build?.sourceSchemaVersion===183?settlementClose183SourceProfile:
 build?.sourceSchemaVersion===182?physicalMoney182SourceProfile:
 build?.sourceSchemaVersion===181?reviewedBooks181SourceProfile:
 build?.sourceSchemaVersion===180?fieldService180SourceProfile:
 build?.sourceSchemaVersion===179?checkedReports179SourceProfile:
   build?.sourceSchemaVersion===178?operations178SourceProfile:
   build?.sourceSchemaVersion===177?ownerOperations177SourceProfile:
   build?.sourceSchemaVersion===176?resolutionReference176SourceProfile:
   build?.sourceSchemaVersion===175?currentAccounting175SourceProfile:
   build?.sourceSchemaVersion===174?unclassified174SourceProfile:undefined;
 return profile?.registered===true&&profile.migrationRegistrySha256===build?.migrationRegistrySha256;
}
