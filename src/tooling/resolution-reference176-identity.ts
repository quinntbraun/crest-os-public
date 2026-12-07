import {currentAccounting175History} from './current-accounting175-identity.ts';
export const resolutionReference176Identity=Object.freeze({version:'20270531185600',name:'unclassified_resolution_reference_recovery'});
export const resolutionReference176SourceProfile=Object.freeze({sourceSchemaVersion:176 as const,candidateRevision:6,registered:false,migrationSha256:'39b197678861840de417d9d13098b191dd2f5955801c17c2819ff45580c6dc33',migrationRegistrySha256:'aac0705d6857526a9a602f91a5b1fb99380be872eb0bd589f909a1303f62cb81'});
export function resolutionReference176History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===176&&currentAccounting175History(rows.slice(0,175))&&rows[175]?.version===resolutionReference176Identity.version&&rows[175]?.name===resolutionReference176Identity.name;
}
