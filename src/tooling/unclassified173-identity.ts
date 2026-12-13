import {createHash} from 'node:crypto';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';

export const unclassified173Identity=Object.freeze({version:'20270528185600',name:'unclassified_money_current'});
// Proposed isolated source only. Recognition never grants normal admission.
export const unclassified173SourceProfile=Object.freeze({sourceSchemaVersion:173 as const,registered:false,migrationSha256:'515409ee81ce9a1768be366b235fede740d2d765033527e9d91dcfb62b2ef1d8',migrationRegistrySha256:'b0e076d80a82d555bbf2273cd90309e93af68f14bc6d49e052c892391018dd48'});
export function unclassified173History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===173&&currentPeriodClosing172History(rows.slice(0,172))&&rows[172]?.version===unclassified173Identity.version&&rows[172]?.name===unclassified173Identity.name;
}
export function unclassified173RegistryBytesMatch(bytes:Uint8Array):boolean{
 return bytes.byteLength<=1048576&&createHash('sha256').update(bytes).digest('hex')===unclassified173SourceProfile.migrationRegistrySha256;
}
