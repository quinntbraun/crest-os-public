import {currentAccounting175History} from './current-accounting175-identity.ts';
export const resolutionReference176Identity=Object.freeze({version:'20270531185600',name:'unclassified_resolution_reference_recovery'});
export const resolutionReference176SourceProfile=Object.freeze({sourceSchemaVersion:176 as const,candidateRevision:3,registered:false,migrationSha256:'e3ea79081305e8f016a95c357023850614554db58f14a4d4fc9390d54ebf8ea6',migrationRegistrySha256:'b0053fa2d8248bc7bfa82062296e80d6e92e51370e3c17e47245a660f4696dc5'});
export function resolutionReference176History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===176&&currentAccounting175History(rows.slice(0,175))&&rows[175]?.version===resolutionReference176Identity.version&&rows[175]?.name===resolutionReference176Identity.name;
}
