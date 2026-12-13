// Identity comparison only. This function grants no recovery/startup authority.
type Source=Readonly<{incidentId:string;operationId:string;pointId:string;database:string;endpoint:string}>;
type Target=Readonly<{incidentId:string;operationId:string;comparison:Readonly<{pointId:string;sourceDatabase:string;sourceEndpoint:string|null;endpoint:string}>}>;
export function periodClosingExclusionIdentityMatches(source:Source,target:Target){
 const compared=target.comparison;
 return source.incidentId===target.incidentId&&source.operationId!==target.operationId&&source.pointId===compared.pointId&&source.database===compared.sourceDatabase&&compared.sourceEndpoint!==null&&source.endpoint===compared.sourceEndpoint&&source.endpoint!==compared.endpoint;
}
