import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';

// Exercise the collector's actual allowlist against the filenames produced by
// both export screenshot writers. An isolated export job has no other pictures.
describe('isolated export browser evidence collection',()=>{
 const runner=readFileSync(new URL('../../scripts/run-browser-group.mjs',import.meta.url),'utf8');
 const expression=runner.match(/\.filter\(name=>(\/.*?\/)\.test\(name\)\)/);
 if(!expression)throw Error('BROWSER_SCREENSHOT_COLLECTOR_REVIEW_REQUIRED');
 const allowed=new RegExp(expression[1]!.slice(1,-1));
 it('collects both engines and every actual export screenshot family without relying on another group',()=>{
  const names=['chromium','webkit'].flatMap(engine=>[
   ...[320,390,768,1440].map(width=>`export-files-${engine}-${width}.png`),
   ...['ready','prepared'].flatMap(state=>[320,390,768,1440].map(width=>`export-center-${state}-${engine}-${width}.png`)),
   ...[138,140,141,142].flatMap(version=>[390,1440].map(width=>`current-original-zip-${version}-${engine}-${width}.png`))
  ]);
  expect(names.filter(name=>allowed.test(name))).toEqual(names);
 });
 it('keeps unrelated files and private browser artifacts outside the image inventory',()=>{
  for(const name of ['credentials.json','storageState.json','trace.zip','export-files-chromium-390.har','export-files-chromium-390.png.json','private.png'])expect(allowed.test(name)).toBe(false);
 });
});
