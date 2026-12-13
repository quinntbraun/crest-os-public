import {createHash} from 'node:crypto';
import {currentClosingExport173History} from './current-closing-export173-identity.ts';

export const unclassified174Identity=Object.freeze({version:'20270529185600',name:'unclassified_money_current_successor'});
export const unclassified174SourceProfile=Object.freeze({sourceSchemaVersion:174 as const,registered:false,migrationSha256:'a0cc4f459d56a2a376cf4435cdbaf3a4d180f0d10a0ac4bdd22075618a1e8e40',migrationRegistrySha256:'6afe4090360bbddc2e6b17439b1b032d40059e1feeb5831d9684a6487344cd33'});
export function unclassified174History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===174&&currentClosingExport173History(rows.slice(0,173))&&rows[173]?.version===unclassified174Identity.version&&rows[173]?.name===unclassified174Identity.name;
}
export function unclassified174RegistryBytesMatch(bytes:Uint8Array):boolean{
 return bytes.byteLength<=1048576&&createHash('sha256').update(bytes).digest('hex')===unclassified174SourceProfile.migrationRegistrySha256;
}
