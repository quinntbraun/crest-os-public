import {readPrivateToolText} from '../src/tooling/private-tool-files.ts';
import {parseRecoveryJson} from '../src/tooling/recovery-json.ts';
import {exactCustomerObject as exact} from '../src/customer/customer-contract.ts';
import {createPinnedRecoveryExportDecryption} from '../src/tooling/recovery-database-capture.ts';
import {recoverEncryptedClosingExport} from '../src/tooling/period-closing-export-recovery.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 if(process.argv.length!==3||process.platform!=='linux')throw Error('CLOSING_EXPORT_RECOVERY_REVIEW_REQUIRED');
 const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(900000)]),request=parseRecoveryJson(await readPrivateToolText(process.argv[2],16384,signal),16384);
 if(!exact(request,['schemaVersion','directory','completionSha256','outputParent','workspace','identityFile','ageExecutable'])||request.schemaVersion!==1||!['directory','completionSha256','outputParent','workspace','identityFile','ageExecutable'].every(key=>typeof request[key]==='string'))throw Error('CLOSING_EXPORT_RECOVERY_REVIEW_REQUIRED');
 const decrypt=await createPinnedRecoveryExportDecryption({age:request.ageExecutable}),result=await recoverEncryptedClosingExport({directory:request.directory,completionSha256:request.completionSha256,outputParent:request.outputParent,workspace:request.workspace,identityFile:request.identityFile},decrypt,signal);
 process.stdout.write(JSON.stringify(result.forOperator())+'\n');
}catch{process.stderr.write('CLOSING_EXPORT_RECOVERY_REVIEW_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
