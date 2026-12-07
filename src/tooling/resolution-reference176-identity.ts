import {currentAccounting175History} from './current-accounting175-identity.ts';
export const resolutionReference176Identity=Object.freeze({version:'20270531185600',name:'unclassified_resolution_reference_recovery'});
export const resolutionReference176SourceProfile=Object.freeze({sourceSchemaVersion:176 as const,candidateRevision:5,registered:false,migrationSha256:'5f45fd8c39fe86d1a72577cd5f4086c46113331453f94964ef1190e22a156c3c',migrationRegistrySha256:'e41738e80578cfda65b08f83c6d104fb0bda00c88168f330cc679ed66ba6cae1'});
export function resolutionReference176History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===176&&currentAccounting175History(rows.slice(0,175))&&rows[175]?.version===resolutionReference176Identity.version&&rows[175]?.name===resolutionReference176Identity.name;
}
