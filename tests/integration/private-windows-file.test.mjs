import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,mkdtemp,writeFile,realpath,lstat,rm} from 'node:fs/promises';
import {join,resolve,dirname,basename} from 'node:path';
import {assertPrivateWindowsFile} from '../../src/tooling/private-windows-file.ts';
const execute=promisify(execFile);

test('Windows file guards inspect literal names, private data and executable integrity',{skip:process.platform!=='win32',timeout:60000},async t=>{
 const parent=resolve('.local'),directory=await mkdtemp(join(parent,'windows-file-permission-'));
 const names=['private[1]$(no-command).json','readable.json','writable.exe'];
 try{
  for(const name of names)await writeFile(join(directory,name),'FICTIONAL FILE PERMISSION TEST ONLY',{mode:0o600});
  await mkdir(join(directory,'unsafe-directory'));
  const program=String.raw`
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
try{
 $me=[Security.Principal.WindowsIdentity]::GetCurrent().User
 foreach($name in @('private[1]$(no-command).json','readable.json','writable.exe','unsafe-directory')){
  $file=Join-Path $env:CREST_ACL_TEST_ROOT $name
  $security=if($name -eq 'unsafe-directory'){[Security.AccessControl.DirectorySecurity]::new()}else{[Security.AccessControl.FileSecurity]::new()}
  $security.SetOwner($me)
  $security.SetAccessRuleProtection($true,$false)
  foreach($sid in @($me.Value,'S-1-5-18','S-1-5-32-544')){
   $rule=[Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new($sid),[Security.AccessControl.FileSystemRights]::FullControl,[Security.AccessControl.AccessControlType]::Allow)
   $security.AddAccessRule($rule)
  }
  if($name -ne 'private[1]$(no-command).json'){
   $rights=if($name -eq 'readable.json'){[Security.AccessControl.FileSystemRights]::ReadData}else{[Security.AccessControl.FileSystemRights]::WriteData}
   $security.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new([Security.Principal.SecurityIdentifier]::new('S-1-1-0'),$rights,[Security.AccessControl.AccessControlType]::Allow))
  }
  Microsoft.PowerShell.Security\Set-Acl -LiteralPath $file -AclObject $security
 }
 [Console]::Out.WriteLine('WINDOWS_TEST_FIXTURES_PROTECTED')
}catch{[Console]::Error.WriteLine('WINDOWS_TEST_FIXTURE_FAILED');exit 1}
`;
  const root=process.env.SystemRoot,prepared=await execute(join(root,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoLogo','-NoProfile','-NonInteractive','-Command',program],{windowsHide:true,timeout:10000,maxBuffer:4096,env:{NODE_ENV:'production',SystemRoot:root,WINDIR:root,PSModulePath:join(root,'System32/WindowsPowerShell/v1.0/Modules'),CREST_ACL_TEST_ROOT:directory}});
  assert.equal(prepared.stdout.trim(),'WINDOWS_TEST_FIXTURES_PROTECTED');const signal=new AbortController().signal;
  await t.test('accepts the owner-private file with a literal bracket and shell-like name',async()=>{await assertPrivateWindowsFile(join(directory,names[0]),'private-data',signal);});
  await t.test('refuses another principal reading private contents',async()=>{await assert.rejects(assertPrivateWindowsFile(join(directory,names[1]),'private-data',signal),{message:'PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED'});});
  await t.test('refuses another principal modifying executable contents',async()=>{await assert.rejects(assertPrivateWindowsFile(join(directory,names[2]),'executable',signal),{message:'PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED'});});
  await t.test('accepts a protected operator directory and refuses foreign directory writes',async()=>{await assertPrivateWindowsFile(directory,'operator-directory',signal);await assert.rejects(assertPrivateWindowsFile(join(directory,'unsafe-directory'),'operator-directory',signal),{message:'PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED'});});
  await t.test('refuses directories and UNC paths before starting a child process',async()=>{await assert.rejects(assertPrivateWindowsFile(directory,'private-data',signal),{message:'PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED'});await assert.rejects(assertPrivateWindowsFile('\\\\unowned.invalid\\share\\private.json','private-data',signal),{message:'PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED'});});
 }finally{
  const target=await realpath(directory);assert.equal(dirname(target),await realpath(parent));assert(basename(target).startsWith('windows-file-permission-'));assert(!(await lstat(directory)).isSymbolicLink());await rm(target,{recursive:true,force:true});
 }
});

test('operator command processes fail closed without exposing a private profile path',{timeout:15000},async()=>{
 const privatePath=resolve('.local/fictional-never-read-private-profile.json');
 for(const script of ['install-hosted176.mjs','inspect-hosted176.mjs']){
  const result=await execute(process.execPath,['--conditions=react-server',join('scripts',script),'--profile',privatePath],{env:{...process.env,CREST_ENV:'production'},windowsHide:true,timeout:5000,maxBuffer:16384}).then(()=>null,error=>error);
  assert(result);assert.equal(result.code,1);assert.equal(result.stdout,'');assert.equal(result.stderr.trim(),'HOSTED_INSTALL176_OPERATOR_REVIEW_REQUIRED phase=profile databaseDispatchStarted=false retryAuthorized=false');assert(!result.stderr.includes(privatePath));
 }
});
