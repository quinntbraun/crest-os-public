import compatibility from '../../release/compatibility.json' with {type:'json'};
import {productionReleaseAccepted} from '../security/production-capabilities.ts';
import {readProductionContactImportWorkerProfile} from './production-contact-import-worker.ts';

const shutdown=new AbortController(),stop=()=>shutdown.abort();
let failure='PRODUCTION_CONTACT_IMPORT_WORKER_FAILED';
try{
 Object.assign(process.env,{NODE_ENV:'production'});const args=process.argv.slice(2);
 if(args.length!==2||args[0]!=='--production-contact-import-worker'||!args[1])throw Error();
 if(!productionReleaseAccepted(compatibility)){failure='PRODUCTION_RELEASE_NOT_ACCEPTED';throw Error();}
 const tick=(await readProductionContactImportWorkerProfile(args[1])).open();
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
 const processed=await tick(AbortSignal.any([shutdown.signal,AbortSignal.timeout(285000)]));
 if(typeof processed!=='boolean'||shutdown.signal.aborted)throw Error();
 // A processed item is not a customer count or proof of an accepted import.
 // The owner workflow must inspect the durable batch outcome separately.
 console.info(processed?'CONTACT_IMPORT_WORKER_PROCESSED':'CONTACT_IMPORT_WORKER_NO_WORK');
}catch{console.error(failure);process.exitCode=1;}
finally{process.off('SIGTERM',stop);process.off('SIGINT',stop);}
