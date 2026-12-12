import {runManagedInstallPreparationCommand} from '../src/tooling/managed-install-preparation-command.ts';
const controller=new AbortController(),stop=()=>controller.abort();
process.once('SIGINT',stop);process.once('SIGTERM',stop);
try{process.stdout.write(JSON.stringify(await runManagedInstallPreparationCommand(process.argv.slice(2),controller.signal))+'\n');}
catch{process.stderr.write('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED\n');process.exitCode=1;}
finally{process.removeListener('SIGINT',stop);process.removeListener('SIGTERM',stop);}
