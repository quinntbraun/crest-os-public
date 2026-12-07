import {registeredFeeRuntimeBuild} from './owner-money-runtime-build.ts';
import {transit149SourceProfile} from '../tooling/transit149-catalog.ts';
import {openingTransfer148SourceProfile} from '../tooling/opening-transfer148-catalog.ts';
import {periodClose146SourceProfile} from '../tooling/period-close146-catalog.ts';
import {businessTransfer147SourceProfile} from '../tooling/business-transfer147-catalog.ts';
import {openingPosted144SourceProfile} from '../tooling/opening-posted144-catalog.ts';
import {openingJournal145SourceProfile} from '../tooling/opening-journal145-catalog.ts';
type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredPostedOpeningBuild(build:Build){
 const profile=build?.sourceSchemaVersion===149?transit149SourceProfile:build?.sourceSchemaVersion===148?openingTransfer148SourceProfile:build?.sourceSchemaVersion===144?openingPosted144SourceProfile:build?.sourceSchemaVersion===145?openingJournal145SourceProfile:build?.sourceSchemaVersion===146?periodClose146SourceProfile:build?.sourceSchemaVersion===147?businessTransfer147SourceProfile:null;
 return registeredFeeRuntimeBuild(build)||!!profile&&profile.registered&&build?.migrationRegistrySha256===profile.migrationRegistrySha256;
}
export function registeredOpeningCommandBuild(build:Build){
 return registeredFeeRuntimeBuild(build)||(build?.sourceSchemaVersion===145||build?.sourceSchemaVersion===146||(build?.sourceSchemaVersion===147||build?.sourceSchemaVersion===148||build?.sourceSchemaVersion===149))&&registeredPostedOpeningBuild(build);
}
