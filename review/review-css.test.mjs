import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {buildReview} from './server.mjs';

test('sample workspace serves compiled component styles with matching JavaScript classes',{timeout:30000},async()=>{
 const directory=await mkdtemp(join('.local','review-css-')),assets=await buildReview(directory);
 assert(Buffer.byteLength(assets.js)<=2097152);assert(Buffer.byteLength(assets.css)<=262144);
 const scoped=[...assets.css.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*payment[A-Za-z0-9_-]*)\b/g)].map(match=>match[1]);
 assert(scoped.length>0,'payment component CSS must be compiled and retained');
 assert(scoped.some(name=>assets.js.includes(name)),'rendered component class names must match the served CSS');
 assert(assets.css.includes('accent-color:')&&assets.css.includes('min-height:46px'),'component interaction styles must be present');
 const saved=JSON.parse(await readFile(assets.assetFile,'utf8'));assert.equal(saved.js,assets.js);assert.equal(saved.css,assets.css);
});
