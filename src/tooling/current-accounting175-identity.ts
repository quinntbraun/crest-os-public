import {unclassified174History} from './unclassified174-identity.ts';

// Forward adoption is staged separately; qualified174 bytes remain unchanged.
export const currentAccounting175Identity=Object.freeze({version:'20270530185600',name:'current_accounting_workspace_adoption'});
export const currentAccounting175SourceProfile=Object.freeze({sourceSchemaVersion:175 as const,registered:false,migrationSha256:'297dc936975047a0f9e9e04d870dff1ec593341f41e6d953d6f58410095e62cf',migrationRegistrySha256:'aceb947375eb840e4d57013ebf54afeba396ff5a0ad08c0d8e95678122bb6739'});
export function currentAccounting175History(rows:readonly Readonly<{version:string;name:string}>[]|null|undefined):boolean{
 return Array.isArray(rows)&&rows.length===175&&unclassified174History(rows.slice(0,174))&&rows[174]?.version===currentAccounting175Identity.version&&rows[174]?.name===currentAccounting175Identity.name;
}
