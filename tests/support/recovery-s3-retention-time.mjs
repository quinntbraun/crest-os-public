import assert from 'node:assert/strict';

// The pinned S3 serializer omits a zero fractional second; retain the exact instant.
export function recoveryS3RetentionTime(value){
 assert.equal(typeof value,'string');
 const canonical=new Date(value).toISOString();
 assert(value===canonical||value===canonical.replace('.000Z','Z'));
 return canonical;
}
