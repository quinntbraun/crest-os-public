import assert from 'node:assert/strict';
import {recoveryReleaseFileLimit,recoveryReleasePartLimit} from '../../src/tooling/recovery-release-files.ts';

// Keep small fixture parts without exceeding the real archive's 128-part limit.
export function recoveryDistributionPartSize(archiveByteSizes){
 const quantum=8*1024*1024;
 assert(Array.isArray(archiveByteSizes)&&archiveByteSizes.length>0);
 assert(archiveByteSizes.every(size=>Number.isSafeInteger(size)&&size>0&&size<=recoveryReleaseFileLimit));
 const size=Math.max(quantum,Math.ceil(Math.max(...archiveByteSizes)/128/quantum)*quantum);
 assert(size<=recoveryReleasePartLimit&&archiveByteSizes.every(bytes=>Math.ceil(bytes/size)<=128));
 return size;
}
