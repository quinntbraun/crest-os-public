import {createHash} from 'node:crypto';
import {currentPeriodClosing171History} from './current-period-closing171-identity.ts';

export const currentPeriodClosing172Identity=Object.freeze({version:'20270528185500',name:'period_closing_runtime_permissions'});
// Registered isolated candidate; production activation and full release acceptance remain gated.
export const currentPeriodClosing172SourceProfile:Readonly<{sourceSchemaVersion:172;registered:boolean;migrationSha256:string;migrationRegistrySha256:string}>=Object.freeze({sourceSchemaVersion:172,registered:true,migrationSha256:'dca544c7218c1918506018743f9e45733ec8d55b7574d47e8177f7ff55d1e328',migrationRegistrySha256:'e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff'});

export function currentPeriodClosing172History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===172&&currentPeriodClosing171History(rows.slice(0,171))&&rows[171]?.version===currentPeriodClosing172Identity.version&&rows[171]?.name===currentPeriodClosing172Identity.name;
}
export function currentPeriodClosing172RegistryBytesMatch(bytes:Uint8Array):boolean{
 return bytes.byteLength<=1048576&&createHash('sha256').update(bytes).digest('hex')===currentPeriodClosing172SourceProfile.migrationRegistrySha256;
}
