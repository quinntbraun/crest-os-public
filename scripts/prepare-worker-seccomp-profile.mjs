// Pinned Apache-2.0 Moby baseline; only getpriority becomes more restrictive.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),baseFile='release/third-party/moby-seccomp-default-v0.2.1.json';
const bytes=await readFile(new URL(baseFile,root)),hash=value=>createHash('sha256').update(value).digest('hex');
assert.equal(hash(bytes),'536529b665dd0972c37bfb569f5d4ac8a53592e7b00752bc39ff063ca9864c74');
const base=JSON.parse(bytes);assert.equal(base.defaultAction,'SCMP_ACT_ERRNO');let removed=0;
const profile={...base,syscalls:base.syscalls.map(rule=>({...rule,names:rule.names.filter(name=>{if(name!=='getpriority')return true;assert.equal(rule.action,'SCMP_ACT_ALLOW');removed++;return false;})})).filter(rule=>rule.names.length)};
assert.equal(removed,1);profile.syscalls.push({names:['getpriority'],action:'SCMP_ACT_ERRNO',errnoRet:131});
const text=JSON.stringify(profile),derivedFile='release/third-party/crest-worker-seccomp-v1.json';
await writeFile(new URL(derivedFile,root),text+'\n');
await writeFile(new URL('release/third-party/moby-seccomp-source.json',root),JSON.stringify({schemaVersion:1,profile:'crest.file-worker-seccomp.v1',upstreamRepository:'https://github.com/moby/profiles',upstreamTag:'seccomp/v0.2.1',upstreamCommit:'5ad5f40ecde90d78e4a7c861c003fe92747d5518',upstreamFile:'seccomp/default.json',baseFile,baseSha256:hash(bytes),licenseFile:'release/third-party/MOBY-PROFILES-LICENSE',derivedFile,derivedCanonicalSha256:hash(text),onlyRestrictionAdded:{syscall:'getpriority',action:'SCMP_ACT_ERRNO',errnoRet:131},daemonDefaultEquivalenceClaimed:false},null,2)+'\n');
process.stdout.write(JSON.stringify({derivedCanonicalSha256:hash(text),upstreamAllowsRemoved:removed})+'\n');
