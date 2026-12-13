import 'server-only';
import {verifiedPeriodClosing168RecoveryPoint} from './period-closing-recovery-point.ts';
import {verifiedPeriodClosing168PreparedData} from './period-closing-data-restore.ts';
import {readRecoveryOfflineMaterial,materializeRecoveryOfflineConfiguration} from './recovery-offline-material.ts';
import {readPrivateToolText} from './private-tool-files.ts';
import {createHash} from 'node:crypto';

type Input=Readonly<{point:unknown;source:string;plaintext:Readonly<{byteSize:number;sha256:string}>;parent:string}>;
type Configuration=Readonly<{point:unknown;pointId:string;businessId:string;referenceDirectoryId:string;profilePath:string;profileSha256:string}>;
const configurations=new WeakMap<object,Configuration>();
export function verifiedPeriodClosing168RecoveryConfiguration(value:unknown){const result=value&&typeof value==='object'?configurations.get(value):undefined;if(!result)throw Error('PERIOD_CLOSING_RECOVERY_CONFIGURATION_REQUIRED');return result;}
// Decrypted separately held material is checked against the authenticated point
// recipe. Original decryption keys are preserved; this is not key rotation,
// certificate validation, provider authority or permission to start services.
export async function materializePeriodClosing168RecoveryConfiguration(input:Input,signal:AbortSignal){
 try{
  const {point,source,parent}=input,plaintext=Object.freeze({...input.plaintext}),saved=verifiedPeriodClosing168RecoveryPoint(point),data=verifiedPeriodClosing168PreparedData(saved.data),recipe=saved.configuration,recipeSource=JSON.stringify(recipe);
  if(recipe.binding.businessId!==data.binding.businessId)throw Error('BINDING_REQUIRED');
  const material=readRecoveryOfflineMaterial({source,plaintext,recipeSource,expected:recipe.binding}),written=await materializeRecoveryOfflineConfiguration({material,recipeSource,expected:recipe.binding,parent},signal),file=written.forRecoveryTools();
  const evidence=Object.freeze({profile:'crest.held-period-closing168-recovery-configuration.v1' as const,authenticatedPointRecipeBound:true as const,originalSecretsReconstructed:true as const,originalKeyMaterialPreserved:true as const,privateFileCount:file.fileCount,platformDirectoryFlush:file.platformDirectoryFlush,credentialsRotated:false as const,certificateValidityVerified:false as const,independentCustodyVerified:false as const,applicationStarted:false as const,normalRecoveryAdmitted:false as const,completeBackup:false as const});
  const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_RECOVERY_CONFIGURATION_PRIVATE');}});
  const profileSource=await readPrivateToolText(file.profilePath,65537,signal),profileSha256=file.profileSha256;if(createHash('sha256').update(profileSource).digest('hex')!==profileSha256)throw Error('PROFILE_BYTES_CHANGED');
  configurations.set(result,Object.freeze({point,pointId:data.binding.pointId,businessId:data.binding.businessId,referenceDirectoryId:recipe.binding.referenceDirectoryId,profilePath:file.profilePath,profileSha256}));return result;
 }catch{throw Error('PERIOD_CLOSING_RECOVERY_CONFIGURATION_REQUIRED');}
}
