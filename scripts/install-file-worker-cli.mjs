import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {chmod,copyFile,lstat,mkdir,readFile,writeFile} from 'node:fs/promises';
import {fetchReleaseAsset} from './fetch-release-asset.mjs';

const pin=JSON.parse(await readFile(new URL('../release/file-worker/runtime.json',import.meta.url),'utf8'));
if(process.platform!=='linux'||process.arch!=='x64')throw Error('FILE_WORKER_PLATFORM_REQUIRED');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const root='/opt/crest-file-worker';
await mkdir(root,{recursive:true});
for(const [url,size,hash,name] of [[pin.packageUrl,pin.packageByteSize,pin.packageSha256,'docker-ce-cli.deb'],[pin.sourceUrl,pin.sourceByteSize,pin.sourceSha256,'docker-cli-source.tar.gz']]){
 const bytes=await fetchReleaseAsset(url,'file-worker-cli',60000);
 if(bytes.length!==size||sha(bytes)!==hash)throw Error('FILE_WORKER_ASSET_CHECKSUM_FAILED');
 await writeFile(`${root}/${name}`,bytes,{mode:0o644});
}
// Extract files only; never install the package or run package-maintainer scripts.
execFileSync('dpkg-deb',['-x',`${root}/docker-ce-cli.deb`,`${root}/package`],{timeout:15000,stdio:'pipe'});
const binary=`${root}/package/usr/bin/docker`,info=await lstat(binary);
if(!info.isFile()||info.isSymbolicLink()||sha(await readFile(binary))!==pin.executableSha256)throw Error('FILE_WORKER_BINARY_CHECKSUM_FAILED');
await mkdir('/usr/bin',{recursive:true});await copyFile(binary,'/usr/bin/docker');await chmod('/usr/bin/docker',0o755);
if(execFileSync('/usr/bin/docker',['--version'],{encoding:'utf8',timeout:5000}).trim()!==pin.executableVersion)throw Error('FILE_WORKER_BINARY_VERSION_FAILED');
await mkdir(`${root}/notices`,{recursive:true});
const license=execFileSync('tar',['-xOf',`${root}/docker-cli-source.tar.gz`,'cli-29.10.1/LICENSE'],{timeout:15000,maxBuffer:65536});
await writeFile(`${root}/notices/Docker-CLI-LICENSE`,license,{mode:0o644});
await copyFile(`${root}/package/usr/share/doc/docker-ce-cli/README.md`,`${root}/notices/Docker-CLI-README.md`);
await writeFile(`${root}/runtime.json`,JSON.stringify(pin,null,2)+'\n',{mode:0o644});
console.log('FILE_WORKER_CLI_VERIFIED');
