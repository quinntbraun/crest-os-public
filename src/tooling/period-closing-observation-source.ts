// v2/v3 observations authenticate an original source endpoint. A legacy v1
// observation remains readable but cannot silently acquire that authority.
// This projects syntax only; callers authenticate the complete observation and
// database metadata before minting any private comparison capability.
export function periodClosingObservationSource(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Object.hasOwn(value,'profile'))throw Error('PERIOD_CLOSING_OBSERVATION_SOURCE_REQUIRED');const row=value as Record<string,unknown>;
 const projected=Object.hasOwn(row,'schemaRuntimeMemberships');
 if(row.profile==='crest.period-closing-recovery-observation.v1'&&!Object.hasOwn(row,'sourceEndpoint')&&!projected)return null;
 const endpoint=Object.hasOwn(row,'sourceEndpoint')&&typeof row.sourceEndpoint==='string'&&/^[a-f0-9]{64}$/.test(row.sourceEndpoint);
 if(row.profile==='crest.period-closing-recovery-observation.v2'&&endpoint&&!projected)return row.sourceEndpoint as string;
 if(row.profile==='crest.period-closing-recovery-observation.v3'&&endpoint&&projected){
  const raw=row.schemaRuntimeMemberships,schema=row.schema;
  if(raw&&typeof raw==='object'&&!Array.isArray(raw)&&schema&&typeof schema==='object'&&!Array.isArray(schema)){
   const p=raw as Record<string,unknown>,s=schema as Record<string,unknown>,keys=['profile','excludedCount','unprojectedObjectCount','unprojectedSha256'];
   if(Object.keys(p).length===keys.length&&keys.every(key=>Object.hasOwn(p,key))&&p.profile==='crest.inactive-runtime-schema-memberships.v1'&&Number.isSafeInteger(p.excludedCount)&&Number(p.excludedCount)>=0&&Number(p.excludedCount)<=64&&Number.isSafeInteger(p.unprojectedObjectCount)&&Number(p.unprojectedObjectCount)>0&&typeof p.unprojectedSha256==='string'&&/^[a-f0-9]{64}$/.test(p.unprojectedSha256)&&Object.hasOwn(s,'objectCount')&&Number.isSafeInteger(s.objectCount)&&Number(s.objectCount)>0&&Number(p.unprojectedObjectCount)-Number(p.excludedCount)===s.objectCount&&Object.hasOwn(s,'sha256')&&typeof s.sha256==='string'&&/^[a-f0-9]{64}$/.test(s.sha256)&&(p.excludedCount!==0||p.unprojectedSha256===s.sha256))return row.sourceEndpoint as string;
  }
 }
 throw Error('PERIOD_CLOSING_OBSERVATION_SOURCE_REQUIRED');
}
