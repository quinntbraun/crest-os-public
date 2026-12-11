import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {zipSync} from 'fflate';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {inspectReleaseCandidateZip} from '../../src/tooling/release-candidate-zip.ts';
import {releaseCandidate176Fixture,fixtureReleaseHash as hash} from '../support/release-candidate176-fixture.ts';
async function fixture(bytes:Uint8Array,work:(path:string)=>Promise<void>){const root=await mkdtemp(join(tmpdir(),'crest-candidate-zip-')),path=join(root,'fictional.zip');await writeFile(path,bytes);try{await work(path);}finally{await unlink(path);await rmdir(root);}}
const inspect=(path:string,bytes:Uint8Array)=>inspectReleaseCandidateZip(path,{byteSize:bytes.length,sha256:hash(bytes)},new AbortController().signal);
function directoryEntry(bytes:Buffer,name:string){for(let i=0;i<=bytes.length-46;i++)if(bytes.readUInt32LE(i)===0x02014b50){const length=bytes.readUInt16LE(i+28);if(bytes.subarray(i+46,i+46+length).toString()===name)return i;}throw Error('fictional ZIP entry missing');}
it('streams and independently checks every CRC and the manifest-bound source/image hashes',async()=>{const f=releaseCandidate176Fixture(),bytes=zipSync(f.files);await fixture(bytes,async path=>{const value=await inspect(path,bytes);expect(value.files).toHaveLength(4);expect(value.manifest.sourceArchive.sha256).toBe(hash(f.files['crest-os-source.tar']));expect(value.manifest.imageArchive.sha256).toBe(hash(f.files['crest-os-image.tar']));expect(value.manifestSha256).toBe(hash(f.files['build-manifest.json']));expect(value.ciAuthorshipVerified).toBe(false);expect(value.installationAuthorized).toBe(false);});});
it('supports uncompressed members without relaxing checksum checks',async()=>{const bytes=zipSync(releaseCandidate176Fixture().files,{level:0});await fixture(bytes,async path=>{expect((await inspect(path,bytes)).files).toHaveLength(4);});});
it('refuses changed bytes before trusting archive metadata',async()=>{const bytes=zipSync(releaseCandidate176Fixture().files);await fixture(bytes,async path=>{await expect(inspectReleaseCandidateZip(path,{byteSize:bytes.length,sha256:'a'.repeat(64)},new AbortController().signal)).rejects.toThrow('RELEASE_CANDIDATE_ZIP_REVIEW_REQUIRED');});});
it.each(['missing-image','changed-image','wrong-manifest','traversal','unknown-tar'])('refuses %s despite a matching ZIP digest',async kind=>{
 const f=releaseCandidate176Fixture(),files:Record<string,Uint8Array>={...f.files};if(kind==='missing-image')delete files['crest-os-image.tar'];if(kind==='changed-image')files['crest-os-image.tar']=Buffer.from('changed fictional image');if(kind==='wrong-manifest')files['build-manifest.json']=Buffer.from(JSON.stringify({...f.manifest,unexpectedAuthority:true}));if(kind==='traversal')files['../foreign.log']=Buffer.from('fictional');if(kind==='unknown-tar')files['unreviewed.tar']=Buffer.from('fictional');const bytes=zipSync(files);await fixture(bytes,async path=>{await expect(inspect(path,bytes)).rejects.toThrow('RELEASE_CANDIDATE_ZIP_REVIEW_REQUIRED');});
});
it.each(['crc','oversized-manifest','zip64','encryption','multidisk','local-name','symlink','truncated'])('refuses malformed %s metadata with a matching outer digest',async kind=>{
 const f=releaseCandidate176Fixture(),bytes=Buffer.from(zipSync(f.files)),entry=directoryEntry(bytes,kind==='oversized-manifest'?'build-manifest.json':'synthetic.log');let changed=bytes;
 if(kind==='crc')bytes.writeUInt32LE((bytes.readUInt32LE(entry+16)^1)>>>0,entry+16);if(kind==='oversized-manifest')bytes.writeUInt32LE(1048577,entry+24);if(kind==='zip64')bytes.writeUInt32LE(0xffffffff,entry+24);if(kind==='encryption')bytes.writeUInt16LE(bytes.readUInt16LE(entry+8)|1,entry+8);if(kind==='multidisk')bytes.writeUInt16LE(1,bytes.length-22+4);if(kind==='local-name')bytes[bytes.readUInt32LE(entry+42)+30]=0x78;if(kind==='symlink')bytes.writeUInt32LE(0xa1ff0000>>>0,entry+38);if(kind==='truncated')changed=bytes.subarray(0,bytes.length-10);
 await fixture(changed,async path=>{await expect(inspect(path,changed)).rejects.toThrow('RELEASE_CANDIDATE_ZIP_REVIEW_REQUIRED');});
});
it('honors cancellation and does not write extracted members',async()=>{const bytes=zipSync(releaseCandidate176Fixture().files);await fixture(bytes,async path=>{const controller=new AbortController();controller.abort();await expect(inspectReleaseCandidateZip(path,{byteSize:bytes.length,sha256:hash(bytes)},controller.signal)).rejects.toThrow('RELEASE_CANDIDATE_ZIP_REVIEW_REQUIRED');});});
