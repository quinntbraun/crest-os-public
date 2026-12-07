import {currentClosingExport173SourceProfile} from '../tooling/current-closing-export173-identity.ts';
import {currentPeriodClosing172SourceProfile} from '../tooling/current-period-closing172-identity.ts';

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredPeriodClosingRuntimeBuild(build:Build):boolean{
 return !!build&&(currentClosingExport173SourceProfile.registered&&build.sourceSchemaVersion===173&&build.migrationRegistrySha256===currentClosingExport173SourceProfile.migrationRegistrySha256||currentPeriodClosing172SourceProfile.registered&&build.sourceSchemaVersion===172&&build.migrationRegistrySha256===currentPeriodClosing172SourceProfile.migrationRegistrySha256);
}
