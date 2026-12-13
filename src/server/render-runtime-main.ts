import {fileURLToPath} from 'node:url';
import compatibility from '../../release/compatibility.json' with {type:'json'};
import {productionReleaseAccepted} from '../security/production-capabilities.ts';
import {runStagedRuntimeProcess} from '../tooling/runtime-profile-process.ts';

const shutdown=new AbortController(),stop=()=>shutdown.abort();
let failure='RENDER_RUNTIME_START_REVIEW_REQUIRED';
try{
 const args=process.argv.slice(2),mode=args[0];
 if(args.length!==1||mode!=='web'&&mode!=='contact-import')throw Error();
 // Never open the provider's secret mount for a blocked application release.
 if(!productionReleaseAccepted(compatibility)){failure='PRODUCTION_RELEASE_NOT_ACCEPTED';throw Error();}
 if(process.env.RENDER!=='true')throw Error();
 const web=mode==='web',source=web?'/etc/secrets/crest-web-profile.json':'/etc/secrets/crest-contact-import-profile.json';
 const entry=fileURLToPath(new URL(web?'./main.mjs':'./contact-import-worker.mjs',import.meta.url));
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
 await runStagedRuntimeProcess(source,entry,shutdown.signal);
}catch{console.error(failure);process.exitCode=1;}
finally{process.off('SIGTERM',stop);process.off('SIGINT',stop);}
