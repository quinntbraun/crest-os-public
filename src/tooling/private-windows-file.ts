import 'server-only';
import {execFile} from 'node:child_process';
import {lstat} from 'node:fs/promises';
import {join} from 'node:path';

export class PrivateWindowsFileError extends Error{constructor(){super('PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED');this.name='PrivateWindowsFileError';}}
function require(value:unknown):asserts value{if(!value)throw new PrivateWindowsFileError();}

// https://learn.microsoft.com/powershell/module/microsoft.powershell.security/get-acl
// https://learn.microsoft.com/dotnet/api/system.security.accesscontrol.filesystemrights
// Bounded data enters the environment, never the constant shell program.
const inspection=String.raw`
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
try {
 $path=$env:CREST_WINDOWS_FILE_PATH
 $kind=$env:CREST_WINDOWS_FILE_KIND
 if([string]::IsNullOrEmpty($path) -or $kind -notin @('private-data','executable','operator-directory')){throw 'refused'}
 $item=Microsoft.PowerShell.Management\Get-Item -LiteralPath $path -Force
 if($item.PSIsContainer -ne ($kind -eq 'operator-directory') -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0){throw 'refused'}
 $acl=Microsoft.PowerShell.Security\Get-Acl -LiteralPath $path
 $raw=[Security.AccessControl.RawSecurityDescriptor]::new($acl.GetSecurityDescriptorBinaryForm(),0)
 if($null -eq $raw.DiscretionaryAcl -or $raw.DiscretionaryAcl.Count -eq 0){throw 'refused'}
 $me=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
 $owner=$acl.GetOwner([Security.Principal.SecurityIdentifier]).Value
 $trusted=@($me,'S-1-5-18','S-1-5-32-544','S-1-3-4')
 if($kind -ne 'executable') {if($owner -ne $me){throw 'refused'}}
 elseif($owner -notin @($me,'S-1-5-18','S-1-5-32-544')){throw 'refused'}
 $forbidden=[int64][Security.AccessControl.FileSystemRights]::WriteData -bor [int64][Security.AccessControl.FileSystemRights]::AppendData -bor [int64][Security.AccessControl.FileSystemRights]::WriteExtendedAttributes -bor [int64][Security.AccessControl.FileSystemRights]::WriteAttributes -bor [int64][Security.AccessControl.FileSystemRights]::Delete -bor [int64][Security.AccessControl.FileSystemRights]::ChangePermissions -bor [int64][Security.AccessControl.FileSystemRights]::TakeOwnership
 $forbidden=$forbidden -bor [int64][Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles
 if($kind -eq 'private-data'){$forbidden=$forbidden -bor [int64][Security.AccessControl.FileSystemRights]::ReadData -bor [int64][Security.AccessControl.FileSystemRights]::ReadExtendedAttributes -bor [int64][Security.AccessControl.FileSystemRights]::ExecuteFile}
 foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])){
  if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted -and ([int64]$rule.FileSystemRights -band $forbidden) -ne 0){throw 'refused'}
 }
 [Console]::Out.WriteLine('{"privateWindowsFileChecked":true}')
}catch{[Console]::Error.WriteLine('PRIVATE_WINDOWS_FILE_REVIEW_REQUIRED');exit 1}
`;

export async function assertPrivateWindowsFile(path:string,kind:'private-data'|'executable'|'operator-directory',signal:AbortSignal){
 try{
  require(process.platform==='win32'&&typeof path==='string'&&path.length<=4096&&/^[a-z]:[\\/]/i.test(path)&&!/[\p{Cc}]/u.test(path)&&['private-data','executable','operator-directory'].includes(kind));signal.throwIfAborted();
  const before=await lstat(path);require((kind==='operator-directory'?before.isDirectory():before.isFile())&&!before.isSymbolicLink());
  const root=process.env.SystemRoot;require(typeof root==='string'&&/^[a-z]:[\\/]/i.test(root)&&!/[\p{Cc}]/u.test(root));
  const environment:NodeJS.ProcessEnv={NODE_ENV:'production',SystemRoot:root,WINDIR:root,PSModulePath:join(root,'System32/WindowsPowerShell/v1.0/Modules'),CREST_WINDOWS_FILE_PATH:path,CREST_WINDOWS_FILE_KIND:kind};
  for(const name of ['USERPROFILE','TEMP','TMP'])if(process.env[name])environment[name]=process.env[name];
  const output=await new Promise<string>((ok,no)=>execFile(join(root,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoLogo','-NoProfile','-NonInteractive','-Command',inspection],{env:environment,encoding:'utf8',windowsHide:true,timeout:10000,maxBuffer:4096,signal},(error,stdout)=>error?no(new PrivateWindowsFileError()):ok(stdout)));
  require(output.trim()==='{"privateWindowsFileChecked":true}');signal.throwIfAborted();
  const after=await lstat(path);require((kind==='operator-directory'?after.isDirectory():after.isFile())&&!after.isSymbolicLink()&&after.dev===before.dev&&after.ino===before.ino&&after.size===before.size&&after.mtimeMs===before.mtimeMs&&after.ctimeMs===before.ctimeMs);
 }catch{throw new PrivateWindowsFileError();}
}
