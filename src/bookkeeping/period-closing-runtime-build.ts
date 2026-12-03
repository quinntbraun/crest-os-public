import {currentPeriodClosing172SourceProfile} from '../tooling/current-period-closing172-identity.ts';

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredPeriodClosingRuntimeBuild(build:Build):boolean{
 return currentPeriodClosing172SourceProfile.registered&&!!build&&build.sourceSchemaVersion===172&&build.migrationRegistrySha256===currentPeriodClosing172SourceProfile.migrationRegistrySha256;
}
