import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {formatPackedCurrentSourceLogicalFiles} from '../../src/security/current-source-packed-files.ts';
import {readCurrentSourceLogicalFiles,readCurrentSourceLogicalSelection,describeCurrentSourceLogicalFiles} from '../../src/client/current-source-logical-files.ts';
const binding={businessId:'10000000-0000-4000-8000-000000000001',generationId:'20000000-0000-4000-8000-000000000001',appReleaseId:'a'.repeat(40),sourceSchemaVersion:173 as const},observed='2026-12-04T08:00:00.000000+00:00';
const signal=()=>new AbortController().signal;
const inputs=()=>[{name:'customers.csv',bytes:Buffer.from('name,notes\r\nFictional,😀 café\r\n')},{name:'business_records.xlsx',bytes:Buffer.from([0,255,1,2,3,127])},{name:'inventory.json',bytes:Buffer.from('{"synthetic":true}\n')}];
it('round-trips exact176 packed files and refuses a substituted predecessor binding',async()=>{
 const current={...binding,sourceSchemaVersion:176 as const},source=inputs(),packed=await formatPackedCurrentSourceLogicalFiles(source,current,observed,signal()),parts=packed.parts.map(part=>({name:part.name,bytes:Buffer.from(part.content)}));
 const files=await readCurrentSourceLogicalFiles(packed.manifest,parts,current,signal());expect(files.map(row=>({name:row.name,bytes:Buffer.from(row.bytes)}))).toEqual(source);
 await expect(readCurrentSourceLogicalFiles(packed.manifest,parts,binding,signal())).rejects.toThrow();
});
const physical=(result:Awaited<ReturnType<typeof formatPackedCurrentSourceLogicalFiles>>)=>result.parts.map(part=>({name:part.name,bytes:Buffer.from(part.content)}));
async function fixture(){const source=inputs(),packed=await formatPackedCurrentSourceLogicalFiles(source,binding,observed,signal());return{source,packed,parts:physical(packed)};}
it('packs small files into one physical upload without changing any logical name, byte or hash',async()=>{
 const f=await fixture();expect(f.parts).toHaveLength(1);const decoded=await readCurrentSourceLogicalFiles(f.packed.manifest,f.parts,binding,signal());expect(decoded.map(row=>({name:row.name,bytes:Buffer.from(row.bytes)}))).toEqual(f.source);
 const descriptions=await describeCurrentSourceLogicalFiles(f.packed.manifest,binding,signal());expect(descriptions).toHaveLength(3);expect(descriptions.every(file=>file.parts.length===1&&file.parts[0]!.name===f.parts[0]!.name)).toBe(true);
});
it('retrieves either one or several individual files from one shared verified physical part',async()=>{
 const f=await fixture();for(const names of [['customers.csv'],['customers.csv','business_records.xlsx']]){const files=await readCurrentSourceLogicalSelection(f.packed.manifest,f.parts,binding,names,signal());expect(files.map(file=>({name:file.name,bytes:Buffer.from(file.bytes)}))).toEqual(f.source.filter(file=>names.includes(file.name)));}
});
it('keeps large UTF-8 and workbook pieces bounded at the existing four-MiB limit',async()=>{
 const source=[{name:'large.csv',bytes:Buffer.from('😀'.repeat(1048586))},...inputs()],packed=await formatPackedCurrentSourceLogicalFiles(source,binding,observed,signal());expect(packed.parts.length).toBe(2);expect(packed.parts.every(part=>part.bytes<=4194304)).toBe(true);
 const files=await readCurrentSourceLogicalFiles(packed.manifest,physical(packed),binding,signal());expect(files).toHaveLength(source.length);for(const [index,file]of files.entries()){expect(file.name).toBe(source[index]!.name);expect(Buffer.from(file.bytes).equals(source[index]!.bytes)).toBe(true);}
});
it('refuses tampered shared bytes before returning any selected logical data',async()=>{
 const f=await fixture();f.parts[0]!.bytes[0]=f.parts[0]!.bytes[0]!^1;await expect(readCurrentSourceLogicalSelection(f.packed.manifest,f.parts,binding,['customers.csv'],signal())).rejects.toThrow();
});
it.each(['overlap','gap','unknown-part','duplicate-virtual','encoded-hash','extra-key','future-version','wrong-profile'] as const)('refuses %s metadata without relaxing the original verifier',async mode=>{
 const f=await fixture(),root=JSON.parse(f.packed.manifest),piece=root.files[0].parts[0];
 if(mode==='overlap')root.files[1].parts[0].physicalOffsetBytes=0;
 if(mode==='gap')piece.physicalOffsetBytes++;
 if(mode==='unknown-part')piece.physicalName='current_file_0000_part_9999.txt';
 if(mode==='duplicate-virtual')root.files[1].parts[0].name=piece.name;
 if(mode==='encoded-hash')root.files[0].encodedSha256='f'.repeat(64);
 if(mode==='extra-key')root.unreviewed=true;
 if(mode==='future-version')root.sourceSchemaVersion=174;
 if(mode==='wrong-profile')root.profile='crest.current-source-logical-files.v3';
 await expect(readCurrentSourceLogicalFiles(JSON.stringify(root)+'\n',f.parts,binding,signal())).rejects.toThrow();
});
it('refuses missing/duplicate physical data, unknown selection, cancellation and historical relabelling',async()=>{
 const f=await fixture();await expect(readCurrentSourceLogicalFiles(f.packed.manifest,[],binding,signal())).rejects.toThrow();await expect(readCurrentSourceLogicalFiles(f.packed.manifest,[...f.parts,...f.parts],binding,signal())).rejects.toThrow();
 await expect(readCurrentSourceLogicalSelection(f.packed.manifest,[],binding,['missing.csv'],signal())).rejects.toThrow();const stopped=new AbortController();stopped.abort();await expect(readCurrentSourceLogicalFiles(f.packed.manifest,f.parts,binding,stopped.signal)).rejects.toThrow();
 await expect(readCurrentSourceLogicalFiles(f.packed.manifest,f.parts,{...binding,sourceSchemaVersion:170},signal())).rejects.toThrow();await expect(formatPackedCurrentSourceLogicalFiles(inputs(),{...binding,sourceSchemaVersion:170},observed,signal())).rejects.toThrow();
});
