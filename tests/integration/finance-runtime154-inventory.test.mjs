import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {ownerMoney154SourceProfile} from '../../src/tooling/owner-money154-catalog.ts';
test('inventory exact registered154 private finance runtime permissions',async()=>{
 const directory='.local/finance-runtime154-inventory-'+randomUUID();await mkdir(directory);let cluster,sandbox;
 try{
  const raw=await readFile('tests/support/registered154-migration-checksums.json');assert.equal(createHash('sha256').update(raw).digest('hex'),ownerMoney154SourceProfile.migrationRegistrySha256);
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(154));
  const finance=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');
  const signatures=new Set(),capabilities=[];
  for(const file of (await readdir('src/bookkeeping')).filter(file=>file.endsWith('-capability.ts')).sort()){
   const module=await import('../../src/bookkeeping/'+file);
   for(const[name,method]of Object.entries(module))if(name.endsWith('Available')&&typeof method==='function'){
    const value=await method(async(sql,args)=>{assert(Array.isArray(args[0]));for(const signature of args[0])signatures.add(signature.replaceAll('timestamp with time zone','timestamptz').replaceAll(' ',''));return(await finance.query(sql,args)).rows[0].result;},true);
    assert.equal(typeof value,'boolean');capabilities.push({name,available:value});
   }
  }
  const routines=[];
  for(const signature of [...signatures].sort()){
   const row=(await admin.query("SELECT pg_get_userbyid(proowner) AS owner,prosecdef AS definer,encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex') AS sha256,has_function_privilege('crest_finance_preview',oid,'EXECUTE') AS runtime,has_function_privilege('crest_web',oid,'EXECUTE') AS web,has_function_privilege('crest_export',oid,'EXECUTE') AS export,EXISTS(SELECT FROM aclexplode(coalesce(proacl,acldefault('f',proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public FROM pg_proc WHERE oid=to_regprocedure($1)",[signature])).rows[0];
   assert(row,signature);assert.equal(row.owner,'crest_finance_account_owner');assert.equal(row.definer,true);assert.equal(row.web,false);assert.equal(row.export,false);assert.equal(row.public,false);routines.push({signature,...row});
  }
  const proof={sourceSchemaVersion:154,migrationRegistrySha256:ownerMoney154SourceProfile.migrationRegistrySha256,capabilities,routines,missingExecution:routines.filter(row=>!row.runtime).map(row=>row.signature),businessDataWritten:false,productionActivation:false};
  await writeFile(directory+'/inventory.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,capabilities,routines:routines.length,missingExecution:proof.missingExecution.length}));
 }finally{await sandbox?.close();await cluster?.close();}
});

