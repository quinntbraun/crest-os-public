import {registeredFeeRuntimeBuild} from './owner-money-runtime-build.ts';
import {transit149SourceProfile} from '../tooling/transit149-catalog.ts';
import {businessTransfer147SourceProfile} from '../tooling/business-transfer147-catalog.ts';
import {openingTransfer148SourceProfile} from '../tooling/opening-transfer148-catalog.ts';
type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredBusinessTransferBuild(build:Build){const profile=build?.sourceSchemaVersion===149?transit149SourceProfile:build?.sourceSchemaVersion===148?openingTransfer148SourceProfile:build?.sourceSchemaVersion===147?businessTransfer147SourceProfile:null;return registeredFeeRuntimeBuild(build)||!!profile&&profile.registered&&build?.migrationRegistrySha256===profile.migrationRegistrySha256;}
export function registeredOpeningTransferBuild(build:Build){return registeredFeeRuntimeBuild(build)||(build?.sourceSchemaVersion===148||build?.sourceSchemaVersion===149)&&registeredBusinessTransferBuild(build);}
