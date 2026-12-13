import {checkDocumentDeployment} from '../src/tooling/document-deployment-check.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{
 const [applicationProfileFile,...args]=process.argv.slice(2),workerProfileFiles={},kinds=new Map([['--receipt','receipt'],['--photo','custody-photo'],['--supplier','supplier-original'],['--opening-document','opening-document']]);
 if(!applicationProfileFile||args.length===0||args.length%2!==0)throw Error();
 for(let i=0;i<args.length;i+=2){const kind=kinds.get(args[i]);if(!kind||Object.hasOwn(workerProfileFiles,kind))throw Error();workerProfileFiles[kind]=args[i+1];}
 process.stdout.write(JSON.stringify(await checkDocumentDeployment({applicationProfileFile,workerProfileFiles},controller.signal))+'\n');
}catch{process.stderr.write('DOCUMENT_DEPLOYMENT_LOCAL_CHECK_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
