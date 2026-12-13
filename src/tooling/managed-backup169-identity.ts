// Exact proposed backup-role successor identity. No broader future-version rule.
export const managedBackup169Identity=Object.freeze({version:'20270528185200',name:'managed_backup_read_access'});
export function managedBackup169History(rows:readonly Readonly<{version:string;name:string}>[]|undefined){
 return rows?.length===169&&rows[167]?.version==='20270528185100'&&rows[167].name==='managed_provider_compatibility'
  &&rows[168]?.version===managedBackup169Identity.version&&rows[168].name===managedBackup169Identity.name;
}
export function managedBackup169Tip(row:Readonly<{count:unknown;version:unknown;name:unknown}>|undefined){
 return row?.count===169&&row.version===managedBackup169Identity.version&&row.name===managedBackup169Identity.name;
}
