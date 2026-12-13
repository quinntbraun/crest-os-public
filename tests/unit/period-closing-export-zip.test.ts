import {it,expect} from 'vitest';
import {zipSync} from 'fflate';
import {createHash} from 'node:crypto';
import {readClosingExportZip as read} from '../../src/tooling/period-closing-export-zip';
const bytes=Buffer.from('Synthetic exact export bytes 🚗'),sha256=createHash('sha256').update(bytes).digest('hex');
it('decodes only stored bounded files with exact names, lengths and hashes',()=>{
 const zip=zipSync({'manifest.json':bytes},{level:0}),result=read(zip,{'manifest.json':{maximum:100,bytes:bytes.length,sha256}});expect(Buffer.from(result['manifest.json']!)).toEqual(bytes);zip.fill(0);expect(Buffer.from(result['manifest.json']!)).toEqual(bytes);
});
it('rejects unexpected paths, compressed entries, missing files, oversized declarations and wrong hashes',()=>{
 const allowed={'manifest.json':{maximum:100,bytes:bytes.length,sha256}};
 for(const zip of [zipSync({'../private.txt':bytes},{level:0}),zipSync({'manifest.json':bytes,extra:bytes},{level:0}),zipSync({'manifest.json':bytes},{level:6}),zipSync({other:bytes},{level:0})])expect(()=>read(zip,allowed)).toThrow();
 const zip=zipSync({'manifest.json':bytes},{level:0});for(const bound of [{maximum:1},{maximum:100,bytes:1},{maximum:100,sha256:'0'.repeat(64)}])expect(()=>read(zip,{'manifest.json':bound})).toThrow();
});
it('extracts a bounded manifest before accepting any unknown volume payload',()=>{
 const zip=zipSync({'manifest.json':bytes,'crest_customers.csv':Buffer.from('Synthetic CSV')},{level:0});expect(Object.keys(read(zip,null))).toEqual(['manifest.json']);expect(()=>read(zip,{'manifest.json':{maximum:100}})).toThrow();
});
it('allows a physical base volume with more entries than the logical file set',()=>{
 const files:Record<string,Uint8Array>={'manifest.json':bytes};for(let i=0;i<228;i++)files['source_'+i+'.csv.part-000000000']=Buffer.from('Synthetic fragment');
 expect(Object.keys(read(zipSync(files,{level:0}),null))).toEqual(['manifest.json']);
});
