import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {captureOwnerExternalAliasRows163} from '../../src/security/current-business-source.ts';
import {verifyOwnerExternalAliasSource} from '../../src/bookkeeping/owner-external-alias-source.ts';
import {verifyOwnerMixedFeeSource} from '../../src/bookkeeping/owner-mixed-fee-source.ts';
const signature='crest_commands.business_source_page_v20(uuid,text,text,text[],integer)';
export async function exerciseOwnerExternalAliasSource163({sandbox,target,admin,owner,directory}){
 for(const role of ['crest_finance_preview','crest_web','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
 await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');const reader=await sandbox.connect(target);let capture;
 try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');capture=await captureOwnerExternalAliasRows163(owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}
 finally{await reader.query('ROLLBACK');await reader.end();await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');}
 assert.equal(capture.sources.length,215);const verified=verifyOwnerExternalAliasSource(capture);assert.equal(verified.fullOwnerSourceConsistencyVerified,true);assert.equal(verified.aliases.actions,12);assert.equal(verified.aliases.retirements,2);
 const missing=structuredClone(capture);missing.sources=missing.sources.filter(source=>source.source!=='crest.owner_external_alias_actions');missing.recordCount=missing.sources.reduce((n,source)=>n+source.rows.length,0);assert.throws(()=>verifyOwnerExternalAliasSource(missing));assert.throws(()=>verifyOwnerMixedFeeSource({...missing,profile:'crest.current-business-rows.v19'}));
 const tampered=structuredClone(capture),row=tampered.sources.find(source=>source.source==='crest.owner_external_alias_actions').rows.find(row=>row.action_kind==='link');const body=JSON.parse(row.body);body.canonicalRevisionId=body.aliasRevisionId;row.body=JSON.stringify(body);assert.throws(()=>verifyOwnerExternalAliasSource(tampered));
 const payload=structuredClone(capture),op=payload.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.owner.external_alias.link');op.payload_hash='0'.repeat(64);assert.throws(()=>verifyOwnerExternalAliasSource(payload));
 await writeFile(directory+'/owner-external-alias-source-capture.json',JSON.stringify(capture)+'\n');await writeFile(directory+'/owner-external-alias-source-proof.json',JSON.stringify({verified,sourceCount:capture.sources.length,recordCount:capture.recordCount,allAliasRevisionsReleasesAndRetirementsRetained:true,actualSchema3ReceiptAndFeeMatchesIndependentlyVerified:true,missingAliasSourceAndLegacyProjectionRefused:true,changedOriginalAndPayloadRefused:true,fixtureReaderGrantRevoked:true,registered:false,portableFormatsVerified:false,independentDatabaseRestoreVerified:false,productionActivation:false},null,2)+'\n');
}
