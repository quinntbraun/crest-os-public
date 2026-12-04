import {unclassified174SourceProfile} from '../tooling/unclassified174-identity.ts';

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredUnclassifiedOutflowRuntimeBuild(build:Build):boolean{
 return !!build&&unclassified174SourceProfile.registered&&build.sourceSchemaVersion===174&&build.migrationRegistrySha256===unclassified174SourceProfile.migrationRegistrySha256;
}
