import {createHash} from 'node:crypto';
import {currentBusinessExport170History} from './current-business-export170-identity.ts';

// Construction identity only. Registration and runtime admission stay separate.
export const currentPeriodClosing171Identity=Object.freeze({version:'20270528185400',name:'period_closing_current'});
export const currentPeriodClosing171SourceProfile=Object.freeze({
 sourceSchemaVersion:171 as const,
 registered:true as const,
 migrationSha256:'c23dcb79f03e588da4293d7a75afa538fc540e0930347c0fbda87794569b7828',
 migrationRegistrySha256:'46b3fb0e06eab12bbb0caf41b14bedb67204c15f8ed361f922e4014f4e6b086e'
});

export function currentPeriodClosing171History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===171&&rows.every(row=>row!==null&&typeof row==='object'&&typeof row.version==='string'&&typeof row.name==='string')&&
  currentBusinessExport170History(rows.slice(0,170))&&rows[170]?.version===currentPeriodClosing171Identity.version&&rows[170]?.name===currentPeriodClosing171Identity.name;
}

export function currentPeriodClosing171RegistryBytesMatch(bytes:Uint8Array):boolean{
 return bytes.byteLength<=1048576&&createHash('sha256').update(bytes).digest('hex')===currentPeriodClosing171SourceProfile.migrationRegistrySha256;
}
