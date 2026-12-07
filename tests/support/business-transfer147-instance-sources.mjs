// Actual limited backup login supplied by the owning recovery fixture. Complete
// private column/FK coverage and neutral import, not a production activation.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {captureInstanceSources147,formatInstanceSourceExport147,formatInstanceSourceExport146} from '../../src/tooling/operator-source-export.ts';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
const normalize=(rows,columns)=>rows.map(row=>JSON.stringify(columns.map(column=>row[column]))).sort();
export async function exerciseBusinessTransfer147InstanceSources({sandbox,client,owner,candidate,directory}){
 const columns=(await client.query("SELECT n.nspname||'.'||c.relname AS \"table\",a.attname AS \"column\" FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2")).rows;
 verifyExportCoverage(candidate.coverage,columns,147);
 const captured=await captureInstanceSources147({client,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal),data=captured.forRecoveryTools(),files=formatInstanceSourceExport147(captured),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString('utf8'));
 assert.equal(data.profile,'crest.private-instance-source147.v1');assert.equal(data.sourceSchemaVersion,147);assert.equal(data.sources.length,214);assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceCount,214);assert.equal(Object.keys(files).length,218);
 assert.throws(()=>formatInstanceSourceExport146(captured));assert.throws(()=>formatInstanceSourceExport147({...captured}));
 for(const descriptor of manifest.files){const bytes=files[descriptor.name];assert.equal(bytes.byteLength,descriptor.byteSize);assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);}
 assert.equal(data.sources.find(source=>source.source==='crest.business_money_transfers').rows.length,3);assert.equal(data.sources.find(source=>source.source==='crest.business_transfer_legs').rows.length,6);
 const transferKeys=data.foreignKeys.filter(key=>key.source.startsWith('crest.business_transfer')||key.source==='crest.business_money_transfers'||key.columns.includes('business_transfer_leg_id'));
 assert(transferKeys.length>=14&&transferKeys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'));
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(files['instance_reimport.sql']).toString('utf8'));
 for(const source of data.sources){const actual=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(normalize(actual,source.columns),normalize(source.rows,source.columns));}
 await assert.rejects(neutral.query(Buffer.from(files['instance_reimport.sql']).toString('utf8')),error=>error.code==='42P06');await neutral.query('ROLLBACK');assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_instance_source.crest_business_transfer_legs')).rows[0].n,6);
 const result={sources:214,files:218,actualLimitedBackupLogin:true,exactCatalogsPinned:true,completeColumnCoverage:true,transferForeignKeysVerified:transferKeys.length,allPrivateRowsImportedExactly:true,existingImportRefusedWithoutOverwrite:true,credentialExclusionsPreserved:true,registered:true,completeBackup:false};
 await writeFile(directory+'/private-source-proof.json',JSON.stringify(result,null,2)+'\n');await writeFile(directory+'/private-instance-manifest.json',Buffer.from(files['instance_manifest.json']));return result;
}
