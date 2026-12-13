import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {syntheticDocumentSourceSupported} from '../../scripts/synthetic-document-source.mjs';
vi.mock('node:fs/promises',async original=>({...await original<typeof import('node:fs/promises')>(),readFile:vi.fn()}));
const root=readFileSync('tests/support/registered167-migration-checksums.json'),current=readFileSync('tests/support/registered168-migration-checksums.json'),latest=readFileSync('tests/support/registered169-migration-checksums.json'),registered170=readFileSync('tests/support/current170-frozen-migration-checksums.json'),registered171=readFileSync('tests/support/registered171-migration-checksums.json'),registered172=readFileSync('tests/support/registered172-migration-checksums.json'),registered173=readFileSync('tests/support/registered173-migration-checksums.json'),registered176=readFileSync('tests/support/registered176-migration-checksums.json'),registered177=readFileSync('tests/support/registered177-migration-checksums.json'),registered178=readFileSync('tests/support/registered178-migration-checksums.json'),registered179=readFileSync('tests/support/registered179-migration-checksums.json'),registered180=readFileSync('tests/support/registered180-migration-checksums.json'),registered181=readFileSync('tests/support/registered181-migration-checksums.json'),registered182=readFileSync('tests/support/registered182-migration-checksums.json'),registered183=readFileSync('tests/support/registered183-migration-checksums.json'),registered184=readFileSync('supabase/migration-checksums.json'),prior=readFileSync('tests/support/registered166-migration-checksums.json');
afterEach(()=>vi.resetAllMocks());
it('preserves the exact registered167 source for both receipt and supplier launchers',async()=>{vi.mocked(readFile).mockResolvedValue(root);expect(await syntheticDocumentSourceSupported(167,49)).toBe(true);expect(await syntheticDocumentSourceSupported(167,109)).toBe(true);});
it('admits only the exact compatibility168 registry without relabeling the previous source',async()=>{vi.mocked(readFile).mockResolvedValue(current);expect(await syntheticDocumentSourceSupported(168,49)).toBe(true);expect(await syntheticDocumentSourceSupported(168,109)).toBe(true);expect(await syntheticDocumentSourceSupported(167,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(root);expect(await syntheticDocumentSourceSupported(168,109)).toBe(false);});
it('refuses older roots, altered registries and unavailable source evidence',async()=>{for(const bytes of [prior,Buffer.concat([root,Buffer.from(' ')]),Buffer.from('{')]){vi.mocked(readFile).mockResolvedValue(bytes);expect(await syntheticDocumentSourceSupported(167,109)).toBe(false);}vi.mocked(readFile).mockRejectedValue(Error('unavailable'));expect(await syntheticDocumentSourceSupported(167,109)).toBe(false);});
it('does not infer support for noncurrent or unknown release numbers',async()=>{for(const version of [143,157,166,174,999,NaN])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);for(const minimum of [0,48,122,NaN])expect(await syntheticDocumentSourceSupported(167,minimum)).toBe(false);expect(readFile).not.toHaveBeenCalled();});
it('preserves the original explicitly supported preview ranges',async()=>{expect(await syntheticDocumentSourceSupported(109,109)).toBe(true);expect(await syntheticDocumentSourceSupported(49,49)).toBe(true);expect(await syntheticDocumentSourceSupported(108,109)).toBe(false);expect(readFile).not.toHaveBeenCalled();});
it('admits only the exact169 backup-role registry without relabeling168',async()=>{vi.mocked(readFile).mockResolvedValue(latest);expect(await syntheticDocumentSourceSupported(169,109)).toBe(true);expect(await syntheticDocumentSourceSupported(168,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(current);expect(await syntheticDocumentSourceSupported(169,109)).toBe(false);});
it('admits registered170 only at its exact registry while retaining historical169',async()=>{vi.mocked(readFile).mockResolvedValue(registered170);expect(await syntheticDocumentSourceSupported(170,109)).toBe(true);expect(await syntheticDocumentSourceSupported(169,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(latest);expect(await syntheticDocumentSourceSupported(170,109)).toBe(false);});

it('admits registered171 only at its exact registry while retaining frozen170 refusals',async()=>{vi.mocked(readFile).mockResolvedValue(registered171);expect(await syntheticDocumentSourceSupported(171,109)).toBe(true);expect(await syntheticDocumentSourceSupported(170,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(registered170);expect(await syntheticDocumentSourceSupported(171,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(Buffer.concat([registered171,Buffer.from(' ')]));expect(await syntheticDocumentSourceSupported(171,109)).toBe(false);});

it('admits exact registered172 while preserving historical171 and refusing altered bytes',async()=>{vi.mocked(readFile).mockResolvedValue(registered172);expect(await syntheticDocumentSourceSupported(172,109)).toBe(true);expect(await syntheticDocumentSourceSupported(171,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(registered171);expect(await syntheticDocumentSourceSupported(172,109)).toBe(false);vi.mocked(readFile).mockResolvedValue(Buffer.concat([registered172,Buffer.from(' ')]));expect(await syntheticDocumentSourceSupported(172,109)).toBe(false);});

it('admits registered173 only for the complete current-closing registry and preserves exact172',async()=>{vi.mocked(readFile).mockResolvedValue(registered173);expect(await syntheticDocumentSourceSupported(173,109)).toBe(true);expect(await syntheticDocumentSourceSupported(172,109)).toBe(false);for(const bytes of [registered172,Buffer.concat([registered173,Buffer.from(' ')])]){vi.mocked(readFile).mockResolvedValue(bytes);expect(await syntheticDocumentSourceSupported(173,109)).toBe(false);}});

it('admits the exact registered176 document source without relabeling frozen173 or accepting future versions',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered176);expect(await syntheticDocumentSourceSupported(176,49)).toBe(true);expect(await syntheticDocumentSourceSupported(176,109)).toBe(true);expect(await syntheticDocumentSourceSupported(173,109)).toBe(false);expect(await syntheticDocumentSourceSupported(177,109)).toBe(false);
 for(const bytes of [registered173,Buffer.concat([registered176,Buffer.from(' ')])]){vi.mocked(readFile).mockResolvedValue(bytes);expect(await syntheticDocumentSourceSupported(176,109)).toBe(false);}
});

it('admits only the exact frozen 177 release for document tests',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered177);
 expect(await syntheticDocumentSourceSupported(177,109)).toBe(true);
 for(const version of [176,178])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 vi.mocked(readFile).mockResolvedValue(Buffer.concat([registered177,Buffer.from(' ')]));
 expect(await syntheticDocumentSourceSupported(177,109)).toBe(false);
});

it('identifies the registered 184 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered184);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(184,minimum)).toBe(true);
 for(const version of [179,180,181,182,183,185])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered183,Buffer.concat([registered184,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(184,109)).toBe(false);
 }
});
it('identifies the registered 183 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered183);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(183,minimum)).toBe(true);
 for(const version of [179,180,181,182,184])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered182,Buffer.concat([registered183,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(183,109)).toBe(false);
 }
});
it('identifies the registered 182 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered182);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(182,minimum)).toBe(true);
 for(const version of [179,180,181,183])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered181,Buffer.concat([registered182,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(182,109)).toBe(false);
 }
});
it('identifies the registered 181 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered181);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(181,minimum)).toBe(true);
 for(const version of [179,180,182])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered180,Buffer.concat([registered181,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(181,109)).toBe(false);
 }
});
it('identifies the registered 180 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered180);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(180,minimum)).toBe(true);
 for(const version of [178,179,181])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered179,Buffer.concat([registered180,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(180,109)).toBe(false);
 }
});

it('identifies the registered 179 document source and rejects substitutes',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered179);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(179,minimum)).toBe(true);
 for(const version of [177,178,180])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered178,Buffer.concat([registered179,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(179,109)).toBe(false);
 }
});

it('identifies the complete registered 178 document source without extending the preview range',async()=>{
 vi.mocked(readFile).mockResolvedValue(registered178);
 for(const minimum of [49,109])expect(await syntheticDocumentSourceSupported(178,minimum)).toBe(true);
 for(const version of [176,177,179])expect(await syntheticDocumentSourceSupported(version,109)).toBe(false);
 for(const bytes of [registered177,Buffer.concat([registered178,Buffer.from(' ')])]){
  vi.mocked(readFile).mockResolvedValue(bytes);
  expect(await syntheticDocumentSourceSupported(178,109)).toBe(false);
 }
});
