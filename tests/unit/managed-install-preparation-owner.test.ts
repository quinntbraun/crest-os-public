import {expect,it,vi} from 'vitest';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {resolve,join,sep} from 'node:path';
vi.mock('server-only',()=>({}));
vi.mock('node:fs/promises',async original=>{
 const files=await original<typeof import('node:fs/promises')>();
 return {...files,open:(...args:Parameters<typeof files.open>)=>args[1]==='r'&&String(args[0]).includes('crest-install-preparation-')?Promise.resolve({sync:async()=>{},close:async()=>{}}):files.open(...args)};
});
const calls=vi.hoisted(()=>[] as {args:string[]}[]);
vi.mock('node:child_process',()=>({execFile(_file:string,args:string[],_options:unknown,callback:(error:null,output:string)=>void){
 calls.push({args});
 if(args[0]==='rm'){queueMicrotask(()=>callback(null,''));return {};}
 return {stdin:{on(){},end(){queueMicrotask(()=>callback(null,'fictional SQL\n'));}}};
}}));
vi.mock('../../src/tooling/managed-install-preparation.ts',()=>({
 ManagedInstallPreparationError:class extends Error{},
 async prepareManagedInstall176(_input:unknown,ports:{render:(bytes:Uint8Array,kind:string,selection:string)=>Promise<string>}){
  await ports.render(Buffer.from('fictional archive'),'application','fictional selection');
  return {script:'fictional SQL\n',sha256:'a'.repeat(64),emptyData:{businessRows:0},profile:'fictional',sourceCommit:'b'.repeat(40)};
 }
}));
import {runManagedInstallPreparationCommand} from '../../src/tooling/managed-install-preparation-command.ts';

it.each(['linux','win32'])('keeps private selections readable on %s without restoring container privileges',async platform=>{
 const properties=new Map(['platform','getuid','getgid'].map(name=>[name,Object.getOwnPropertyDescriptor(process,name)]));
 const privateRoot=resolve('.local');await mkdir(privateRoot,{recursive:true});
 const directory=await mkdtemp(join(privateRoot,'owner-selection176-'));calls.length=0;
 if(!directory.startsWith(privateRoot+sep))throw Error('UNEXPECTED_TEST_DIRECTORY');
 try{
  for(const name of ['release','baseline','application','history'])await writeFile(join(directory,name),Buffer.from('fictional fixture'),{mode:0o600});
  Object.defineProperty(process,'platform',{configurable:true,value:platform});
  Object.defineProperty(process,'getuid',{configurable:true,value:()=>1001});
  Object.defineProperty(process,'getgid',{configurable:true,value:()=>1002});
  await runManagedInstallPreparationCommand(['--release-manifest',join(directory,'release'),'--release-sha256','a'.repeat(64),'--baseline-manifest',join(directory,'baseline'),'--baseline-sha256','b'.repeat(64),'--application-archive',join(directory,'application'),'--history-archive',join(directory,'history'),'--database','postgres','--output-root',directory],new AbortController().signal);
  const run=calls.find(call=>call.args[0]==='run')!;expect(run).toBeDefined();
  for(const flag of ['--read-only','--network=none','--cap-drop=ALL','--security-opt=no-new-privileges'])expect(run.args).toContain(flag);
  expect(run.args.some(value=>value.includes('target=/selection.txt,readonly'))).toBe(true);
  if(platform==='linux')expect(run.args.slice(run.args.indexOf('--user'),run.args.indexOf('--user')+2)).toEqual(['--user','1001:1002']);
  else expect(run.args).not.toContain('--user');
 }finally{
  for(const[name,descriptor]of properties){if(descriptor)Object.defineProperty(process,name,descriptor);else Reflect.deleteProperty(process,name);}
  await rm(directory,{recursive:true,force:true});
 }
});
