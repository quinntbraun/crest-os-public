import {resolutionReference176SourceProfile} from '../tooling/resolution-reference176-identity.ts';
import {unclassified174SourceProfile} from '../tooling/unclassified174-identity.ts';
import {currentAccounting175SourceProfile} from '../tooling/current-accounting175-identity.ts';

type Build=Readonly<{sourceSchemaVersion:number;migrationRegistrySha256:string}>|null|undefined;
export function registeredUnclassifiedOutflowRuntimeBuild(build:Build):boolean{
 return !!build&&(unclassified174SourceProfile.registered&&build.sourceSchemaVersion===174&&build.migrationRegistrySha256===unclassified174SourceProfile.migrationRegistrySha256||resolutionReference176SourceProfile.registered&&build.sourceSchemaVersion===176&&build.migrationRegistrySha256===resolutionReference176SourceProfile.migrationRegistrySha256||currentAccounting175SourceProfile.registered&&build.sourceSchemaVersion===175&&build.migrationRegistrySha256===currentAccounting175SourceProfile.migrationRegistrySha256);
}
