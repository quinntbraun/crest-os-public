import {runHostedInstall176OperatorCommand} from '../src/tooling/hosted-install176-operator-command.ts';
const controller=new AbortController();
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>controller.abort());
try{console.log(JSON.stringify(await runHostedInstall176OperatorCommand(process.argv.slice(2),controller.signal)));}
catch(error){console.error('HOSTED_INSTALL176_OPERATOR_REVIEW_REQUIRED phase='+(error.phase??'profile')+' databaseDispatchStarted='+(error.databaseDispatchStarted===true)+' retryAuthorized=false');process.exitCode=1;}
