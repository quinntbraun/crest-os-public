import {it,expect} from 'vitest';
import {parseEncryptedClosingDelivery as parse} from '../../src/tooling/period-closing-export-delivery-manifest';
const descriptor=(n:number)=>({file:'release-10000000-0000-4000-8000-'+String(n).padStart(12,'0')+'.age',byteSize:100,sha256:'a'.repeat(64)});
function manifest(){return{schemaVersion:1,profile:'crest.encrypted-closing-export-delivery.v1',metadata:{plaintext:{byteSize:100,sha256:'b'.repeat(64)},ciphertext:descriptor(2)},ciphertexts:[descriptor(1),descriptor(2)],normalRecoveryAdmission:false,completeBackup:false};}
it('binds the control archive exactly once in the final slot without granting plaintext authentication',()=>{const value=parse(JSON.stringify(manifest()));expect(value.encryptedVolumeCount).toBe(1);expect(value.normalRecoveryAdmission).toBe(false);expect(Object.isFrozen(value.ciphertexts)).toBe(true);});
it('refuses missing, duplicate, displaced or mismatched control archives',()=>{
 const m=manifest();for(const bad of [{...m,ciphertexts:[]},{...m,ciphertexts:[descriptor(2)]},{...m,ciphertexts:[descriptor(1),descriptor(1)]},{...m,ciphertexts:[descriptor(2),descriptor(1)]},{...m,metadata:{...m.metadata,ciphertext:{...descriptor(2),sha256:'c'.repeat(64)}}}])expect(()=>parse(JSON.stringify(bad))).toThrow();
});
it('refuses traversal, unknown fields, invalid counts and assurance changes',()=>{
 for(const change of [{file:'../private.age'},{file:'release-'+ 'a'.repeat(36)+'.age'},{byteSize:0},{byteSize:135266305},{sha256:'x'.repeat(64)},{extra:true}]){const m=manifest();m.ciphertexts[0]={...descriptor(1),...change};expect(()=>parse(JSON.stringify(m))).toThrow();}
 for(const change of [{schemaVersion:2},{profile:'other'},{completeBackup:true},{normalRecoveryAdmission:true},{extra:true}])expect(()=>parse(JSON.stringify({...manifest(),...change}))).toThrow();
 expect(()=>parse('{"schemaVersion":1,"schemaVersion":1}')).toThrow();
 const m=manifest();expect(()=>parse(JSON.stringify({...m,metadata:{...m.metadata,plaintext:{byteSize:134217729,sha256:'b'.repeat(64)}}}))).toThrow();
});
it('supports the full source-volume ceiling plus its encrypted control archive',{timeout:15000},()=>{
 const files=Array.from({length:104097},(_,n)=>descriptor(n+1)),m={...manifest(),ciphertexts:files,metadata:{...manifest().metadata,ciphertext:files.at(-1)!}};
 expect(parse(JSON.stringify(m)).ciphertexts.length).toBe(104097);files.push(descriptor(104098));expect(()=>parse(JSON.stringify({...m,metadata:{...m.metadata,ciphertext:files.at(-1)!}}))).toThrow();
});
