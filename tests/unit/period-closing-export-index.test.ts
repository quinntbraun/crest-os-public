import {it,expect} from 'vitest';
import {parseEncryptedClosingIndex as parse} from '../../src/tooling/period-closing-export-delivery-manifest';
import {parseRecoveryJson} from '../../src/tooling/recovery-json';
const cipher=(n:number)=>({file:'release-10000000-0000-4000-8000-'+String(n).padStart(12,'0')+'.age',byteSize:100,sha256:'a'.repeat(64)}),part=(name:string,n:number)=>({name,plaintext:{byteSize:100,sha256:'b'.repeat(64)},ciphertext:cipher(n)});
const index=(volumes:ReturnType<typeof part>[])=>({schemaVersion:1,profile:'crest.encrypted-closing-export-index.v1',volumes,normalRecoveryAdmission:false,completeBackup:false});
it('binds every encrypted volume to the already-parsed source root and delivery order',()=>{
 const volumes=[part('base',1),part('period-close-00000001',2)],root={volumes:volumes.map(v=>({name:v.name}))} as never,delivery={encryptedVolumeCount:2,ciphertexts:volumes.map(v=>v.ciphertext)} as never;
 expect(parse(JSON.stringify(index(volumes)),delivery,root).length).toBe(2);
 for(const bad of [index(volumes.slice(1)),index([...volumes].reverse()),index([{...volumes[0]!,ciphertext:cipher(3)},volumes[1]!]),{...index(volumes),completeBackup:true},{...index(volumes),normalRecoveryAdmission:true},{...index(volumes),extra:true}])expect(()=>parse(JSON.stringify(bad),delivery,root)).toThrow();
});
it('supports the full index byte/array capacity without increasing ordinary recovery JSON bounds',{timeout:15000},()=>{
 // Root/delivery validation is covered separately. Use the maximum descriptor
 // byte widths and actual supported root names, keeping the existing32MiB cap.
 const volumes=Array.from({length:104096},(_,i)=>{const value=part(i===0?'base':i<4096?'base-'+String(i+1).padStart(8,'0'):'period-close-'+String(i-4095).padStart(8,'0'),i+1);value.plaintext.byteSize=134217728;value.ciphertext.byteSize=135266304;return value;}),root={volumes:volumes.map(v=>({name:v.name}))} as never,delivery={encryptedVolumeCount:volumes.length,ciphertexts:volumes.map(v=>v.ciphertext)} as never,text=JSON.stringify(index(volumes));
 expect(Buffer.byteLength(text)).toBeGreaterThan(30000000);expect(Buffer.byteLength(text)).toBeLessThanOrEqual(33554432);expect(parse(text,delivery,root).length).toBe(104096);expect(()=>parseRecoveryJson('{}',33554432)).toThrow();
 volumes.push(part('period-close-00100001',104097));expect(()=>parse(JSON.stringify(index(volumes)),delivery,root)).toThrow();
});
