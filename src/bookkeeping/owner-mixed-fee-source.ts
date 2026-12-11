import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from './held-owner-source.ts';
import {ownerMixedFeeBusinessSourceInventory,ownerMixedFeeFinancialSourceInventory} from './owner-mixed-fee-source-columns.ts';
import {verifyFeeLedgerSourceIntegrity} from './fee-ledger-source-integrity.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from './owner-external-match-correction-integrity.ts';

// Fee ledger proof over a complete declared physical capture. Full owner-source
// reconciliation/capacity and normal recovery admission remain separate gates.
export function verifyOwnerMixedFeeLedgerSource(capture:Pick<CurrentBusinessRows,'businessId'|'sources'|'recordCount'>&Readonly<{profile:string}>){
 if(capture.profile!=='crest.owner-mixed-fee-business-candidate.v1'||capture.sources.length!==ownerMixedFeeBusinessSourceInventory.length)throw Error('OWNER_MIXED_FEE_SOURCE_REQUIRED');
 const byName=new Map(capture.sources.map(source=>[source.source,source]));if(byName.size!==capture.sources.length)throw Error('OWNER_MIXED_FEE_SOURCE_REQUIRED');let records=0;
 for(const descriptor of ownerMixedFeeBusinessSourceInventory){const source=byName.get(descriptor.source);if(!source||!isDeepStrictEqual(source.columns,descriptor.columns))throw Error('OWNER_MIXED_FEE_SOURCE_REQUIRED');
  for(const row of source.rows){if(!isDeepStrictEqual(Object.keys(row).sort(),[...source.columns].sort())||(source.source==='crest.businesses'?row.id:row.business_id)!==capture.businessId||!Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value))throw Error('OWNER_MIXED_FEE_SOURCE_REQUIRED');records++;}
 }if(records!==capture.recordCount||records>100000)throw Error('OWNER_MIXED_FEE_SOURCE_REQUIRED');
 const names=new Set(ownerMixedFeeFinancialSourceInventory.map(source=>source.source)),sources=capture.sources.filter(source=>names.has(source.source));
 const ledger=verifyFeeLedgerSourceIntegrity({...capture,sources},'ownerMixedFee',{allowCustodyFees:true,allowMixedFees:true});
 return Object.freeze({ledger,allDeclaredBusinessSourcesRetained:true as const,fullOwnerSourceConsistencyVerified:false as const,globalCustodyAndPersonalCapacityVerified:false as const,completeBackup:false as const,normalRecoveryAdmission:false as const});
}
export async function captureOwnerMixedFeeSource(businessId:string,query:(sql:string,args:unknown[])=>Promise<unknown[]>,check:()=>void){
 const envelope=await captureHeldOwnerCandidateSource('mixedFee',businessId,query,check);verifyOwnerMixedFeeSource(envelope.forRecoveryTools());return envelope;
}
// Complete owner-source graph, including shared original funding and custody
// capacity. Real-world statement coverage and recovery admission stay separate.
export function verifyOwnerMixedFeeSource(capture:CurrentBusinessRows,options:Readonly<{aliasSource?:CurrentBusinessRows['sources'][number]}>={}){
 const normalized=capture.profile==='crest.current-business-rows.v19'?{...capture,profile:'crest.owner-mixed-fee-business-candidate.v1'}:capture;
 const feeSources=verifyOwnerMixedFeeLedgerSource(normalized);
 const ownerSources=verifyOwnerExternalMatchCorrectionIntegrity({...capture,profile:'crest.current-business-rows.v18'},{allowCustodyFees:true,allowMixedFees:true,...options});
 return Object.freeze({feeSources,ownerSources,fullOwnerSourceConsistencyVerified:true as const,globalCustodyAndPersonalCapacityVerified:true as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
export function formatOwnerMixedFeeSource(envelope:Awaited<ReturnType<typeof captureOwnerMixedFeeSource>>,appReleaseId:string){return formatHeldOwnerCandidateSource('mixedFee',envelope,appReleaseId);}
