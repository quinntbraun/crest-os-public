import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const source=await readFile('public/brand/crest-detailing.png'),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceSha256=sha(source);assert.equal(sourceSha256,'fd5b043318a7b3be61f8f49c338a4821b32200a2951db5bf8483a571edef8b8b');
const icons=[];
for(const size of [180,192,512]){
 // Exact existing artwork, resized without cropping; no source metadata retained.
 // https://sharp.pixelplumbing.com/api-resize/ and /api-operation/#flatten
 const path='public/brand/crest-app-'+size+'.png';await sharp(source).resize({width:size,height:size,fit:'contain'}).flatten({background:'#000000'}).png({compressionLevel:9}).toFile(path);
 const bytes=await readFile(path),metadata=await sharp(bytes).metadata();assert.equal(metadata.width,size);assert.equal(metadata.height,size);assert.equal(metadata.hasAlpha,false);assert.equal(metadata.exif,undefined);icons.push({path,size,byteSize:bytes.length,sha256:sha(bytes)});
}
console.log(JSON.stringify({sourceSha256,icons}));
