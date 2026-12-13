export const recoveryTraceFiles=Object.freeze([
 'recovery-capture-controller.ts','recovery-run.ts','recovery-data-archive.ts',
 'recovery-release-distribution.ts','recovery-release-archive.ts','recovery-release-files.ts',
 'recovery-database-capture.ts','recovery-vault.ts','recovery-attempt.ts',
 'recovery-backup-lease.ts','recovery-backup-reader.ts','recovery-retained-archive.ts','recovery-configuration.ts'
]);
// Inspector data may contain private exception values. Select locations only.
export function recoveryTraceFrames(frames,scripts){
 if(!Array.isArray(frames)||!(scripts instanceof Map))return Object.freeze([]);
 const result=[],seen=new Set();
 for(const frame of frames.slice(0,128)){
  const location=frame?.location,file=scripts.get(location?.scriptId);
  if(!recoveryTraceFiles.includes(file)||!Number.isSafeInteger(location?.lineNumber)||location.lineNumber<0||location.lineNumber>1000000||!Number.isSafeInteger(location?.columnNumber)||location.columnNumber<0||location.columnNumber>1000000)continue;
  const key=file+':'+location.lineNumber+':'+location.columnNumber;if(seen.has(key))continue;seen.add(key);
  result.push(Object.freeze({file:'src/tooling/'+file,line:location.lineNumber+1,column:location.columnNumber+1}));
  if(result.length===8)break;
 }
 return Object.freeze(result);
}
