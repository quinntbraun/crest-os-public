import {readEncryptedClosingExport} from '../src/tooling/period-closing-export-delivery.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 if(process.argv.length!==4)throw Error('CLOSING_EXPORT_DELIVERY_REVIEW_REQUIRED');
 const view=await readEncryptedClosingExport(process.argv[2],process.argv[3],AbortSignal.any([controller.signal,AbortSignal.timeout(900000)])),result=view.forOperator();
 process.stdout.write(JSON.stringify({encryptedVolumeCount:result.encryptedVolumeCount,ciphertextIntegrityVerified:result.ciphertextIntegrityVerified,plaintextAuthenticated:result.plaintextAuthenticated,normalRecoveryAdmission:result.normalRecoveryAdmission,completeBackup:result.completeBackup})+'\n');
}catch{process.stderr.write('CLOSING_EXPORT_DELIVERY_REVIEW_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
