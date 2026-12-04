import {createHash} from 'node:crypto';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';
export const currentClosingExport173Identity=Object.freeze({version:'20270528185600',name:'current_closing_private_exports'});
export const currentClosingExport173SourceProfile=Object.freeze({sourceSchemaVersion:173 as const,registered:true as boolean,migrationSha256:'02ef0e0311a7932fcb0255d6938b1f594520fe482874011db310756117349477',migrationRegistrySha256:'e4592ee4a612bdc9d3ba64df3c14d03a5e17f19abd08d04087fea95bfbbca777'});
export function currentClosingExport173History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined){
 return Array.isArray(rows)&&rows.length===173&&currentPeriodClosing172History(rows.slice(0,172))&&rows[172]?.version===currentClosingExport173Identity.version&&rows[172]?.name===currentClosingExport173Identity.name;
}

export function currentClosingExport173RegistryBytesMatch(bytes:Uint8Array):boolean{return bytes.byteLength<=1048576&&createHash('sha256').update(bytes).digest('hex')===currentClosingExport173SourceProfile.migrationRegistrySha256;}
