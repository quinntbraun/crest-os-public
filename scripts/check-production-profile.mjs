// Local operator check only. Never echo profile bytes, secrets or file paths.
import {readProductionProfile} from '../src/server/production-configuration.ts';
try{
 const args=process.argv.slice(2);if(args.length!==1)throw Error();
 const result=await (await readProductionProfile(args[0])).checkLocalFiles();
 process.stdout.write(JSON.stringify(result)+'\n');
}catch{process.stderr.write('PRODUCTION_PROFILE_LOCAL_CHECK_REQUIRED\n');process.exitCode=1;}
