import {currentAccounting175History} from './current-accounting175-identity.ts';
export const resolutionReference176Identity=Object.freeze({version:'20270531185600',name:'unclassified_resolution_reference_recovery'});
export const resolutionReference176SourceProfile=Object.freeze({sourceSchemaVersion:176 as const,candidateRevision:2,registered:false,migrationSha256:'ee1a7d0f65ac46aa8a45ae7d3067b21b1c74d14b4e830a8246c1449ec7521856',migrationRegistrySha256:'46b8dc1703c8063e829d022ba210fe3ce3853f0651db49a4c0a255e78c2f983b'});
export function resolutionReference176History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===176&&currentAccounting175History(rows.slice(0,175))&&rows[175]?.version===resolutionReference176Identity.version&&rows[175]?.name===resolutionReference176Identity.name;
}
