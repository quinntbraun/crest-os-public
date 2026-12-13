import {parseUnclassifiedClassificationSource} from './unclassified-classification-source.ts';
import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {readSupplierPayableCapacity} from './supplier-payable-capacity.ts';
import {readCapitalRecognitionHistory} from './capital-recognition-source.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const original={payable:'read_fictional_supplier_payable_capacity',capital_recognition:'read_fictional_capital_recognition_history'} as const;
export async function readUnclassifiedResolutionSource(query:Query,args:unknown[],business:string,epoch:string,family:'payable'|'capital_recognition'|'classification',target:string){
 if(args.length!==8||args[7]!==business||!customerUuid(business)||!customerUuid(epoch)||!customerUuid(target)||family!=='classification'&&!Object.hasOwn(original,family))throw Error('UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED');
 if(family==='classification'){
  const raw=await query('SELECT crest_commands.read_unclassified_resolution_source176('+authority+',$9::uuid,$10::text,$11::uuid) AS result',[...args,epoch,family,target]);
  return parseUnclassifiedClassificationSource(raw,business,epoch,target);
 }
 const scoped:Query=async(sql,values)=>{
  if(sql!=='SELECT crest_commands.'+original[family]+'('+authority+',$9::uuid,$10::uuid) AS result'||values.length!==10||values[8]!==epoch||values[9]!==target)throw Error('UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED');
  return query('SELECT crest_commands.read_unclassified_resolution_source176('+authority+',$9::uuid,$10::text,$11::uuid) AS result',[...values.slice(0,9),family,values[9]]);
 };
 if(family==='payable'){
  const value=await readSupplierPayableCapacity(scoped,args,business,epoch,target);
  return Object.freeze({schemaVersion:1 as const,businessId:business,recoveryEpoch:epoch,family,payableId:target,sourceSha256:value.sourceSha256,originalCents:value.originalCents,remainingCents:value.remainingCents,originEffectiveOn:value.originEffectiveOn,originIncurredOn:value.originIncurredOn,postingAuthorized:false as const});
 }
 const value=await readCapitalRecognitionHistory(scoped,args,business,epoch,target);
 return Object.freeze({schemaVersion:1 as const,businessId:business,recoveryEpoch:epoch,family,originId:target,...value});
}
