import {describe,it,expect} from 'vitest';
import {recoveryDistributionPartSize} from '../support/recovery-distribution-part-size.mjs';
import {recoveryReleaseFileLimit,recoveryReleasePartLimit} from '../../src/tooling/recovery-release-files.ts';

describe('actual recovery archive fixture parts',()=>{
 it('reproduces the hosted image overflow and keeps its full archive within the unchanged bound',()=>{
  const hostedImageBytes=1078736384;
  expect(Math.ceil(hostedImageBytes/(8*1024*1024))).toBe(129);
  const size=recoveryDistributionPartSize([76134400,hostedImageBytes]);
  expect(size).toBe(16*1024*1024);
  expect(Math.ceil(hostedImageBytes/size)).toBeLessThanOrEqual(128);
 });
 it('includes worker archives and retains small fixture sizes',()=>{
  expect(recoveryDistributionPartSize([1,10000000])).toBe(8*1024*1024);
  expect(recoveryDistributionPartSize([10000000,1073741824,1,recoveryReleaseFileLimit])).toBe(64*1024*1024);
 });
 it('preserves the production byte and part limits at every size boundary',()=>{
  for(const bytes of [1,8*1024*1024,1073741824,1073741825,recoveryReleaseFileLimit]){
   const size=recoveryDistributionPartSize([bytes]);
   expect(size).toBeLessThanOrEqual(recoveryReleasePartLimit);
   expect(Math.ceil(bytes/size)).toBeLessThanOrEqual(128);
  }
 });
 it.each([[],[0],[-1],[1.5],[NaN],[Infinity],[recoveryReleaseFileLimit+1],['1'],[null]].map(sizes=>[sizes]))('refuses malformed or oversized archive sizes: %j',sizes=>{
  expect(()=>recoveryDistributionPartSize(sizes)).toThrow();
 });
});
