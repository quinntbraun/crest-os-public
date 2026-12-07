import {ownerWorkspace167SourceProfile} from '../tooling/owner-workspace167-catalog.ts';
import {ownerCustodyHistory166SourceProfile} from '../tooling/owner-custody-history166-catalog.ts';
import {ownerCustodyInterval165SourceProfile} from '../tooling/owner-custody-interval165-catalog.ts';
import {custodyFeeReport164SourceProfile} from '../tooling/custody-fee-report164-catalog.ts';
import {ownerReference163SourceProfile} from '../tooling/owner-reference163-catalog.ts';
import {feeOriginal162SourceProfile} from '../tooling/fee-original162-catalog.ts';
import {ownerFee161SourceProfile} from '../tooling/owner-fee161-catalog.ts';
import {ownerExternalMatch160SourceProfile} from '../tooling/owner-external-match160-catalog.ts';
import {createHash} from 'node:crypto';
import {ownerExternalMatch159SourceProfile} from '../tooling/owner-external-match159-catalog.ts';
import {ownerExternalEvidence158SourceProfile} from '../tooling/owner-external-evidence158-catalog.ts';
import {ownerActualReturn157SourceProfile} from '../tooling/owner-actual-return157-catalog.ts';
import {ownerMoney156SourceProfile} from '../tooling/owner-money156-catalog.ts';
import {ownerMoney155SourceProfile} from '../tooling/owner-money155-catalog.ts';
import 'server-only';
import {validateFinanceRuntimeFeatures,financeRuntimeFeatureNames,validateFinanceRuntimeConnection} from '../bookkeeping/finance-runtime-configuration.ts';
import {ownerMoney154SourceProfile} from '../tooling/owner-money154-catalog.ts';

const migrationIdentityDigests:Readonly<Record<number,string>>=Object.freeze({
  "167": "dcfcc5dc2758c16cdf78863c9db9ad6f0e2757eae112caef848b22782744c1ee",
  "166": "d33e285afae44501e8827a6db731f6fb63c008a239213a9d19ba775a000f7ee3",
  "165": "76c04df0515e0918f18b70f798ae54e9f2f973e1ebdc8a7d64ae3b6da582d569",
  "164": "880edfbbb8c7d9e662e378acad3c6387cdd077b577b000030dd5185e29075e72",
  "163": "6038476c05238f39d844619d9823597e6fded3910abe0fbf2ee0548f883b9a91",
  "162": "326b344d27d3316b65537daa7f5c06b7006199da43c7d82348eed0b4e4b83823",
  "161": "b11d822a33e400fc3f485bf92c7eede7f16155c38ee7cc82006d076717fc95bb",
  "154": "ae0685d44a79c4c4bc7465b35c27b604c8fd10bcc869250a70c58d66df8b0157",
  "155": "5ed7ae3c634a9c65b3c7ae3146814dc7fbd43321bcd355bbc9ef6caa23764768",
  "156": "04014365e4133f2b9c9212a51e4f3ff5f8887f540b85990f069054a87b92e043",
  "157": "2480d6555583443bd7b677869b627734e04d6af1f9543deeff36b625d7016f6f",
  "158": "9561dcc565b0ce57b114a07c47d41534dc7af3ee0c2b59e633e5f04e6333e16a",
  "160": "0907299982a93ce12db5f9ea4087e04fb300a0c0d4f56718156967c11b3204e1",
  "159": "b302fab5f4a33560952e2d9052465cc8b22b76fc6bbbd285e067135c72901968"
});

type ExportBinding=Readonly<{sourceSchemaVersion:number;appReleaseId:string;syntheticMigrationIdentity?:readonly Readonly<{version:string;name:string}>[]}>;
function require(value:unknown):asserts value{if(!value)throw Error('SYNTHETIC_CURRENT_FINANCE_REVIEW_REQUIRED');}
// Explicit launcher mode for registered154/155 synthetic releases. This uses the
// same supported feature cohort as genuine154 HTTP acceptance; it cannot activate
// production, migrate a database, invent setup facts or substitute a missing worker.
export function createSyntheticCurrentFinancePreview(webConnection:string,connectionString:string,binding:ExportBinding,supplierWorkerReady:boolean){
 const profile=binding.sourceSchemaVersion===167?ownerWorkspace167SourceProfile:binding.sourceSchemaVersion===166?ownerCustodyHistory166SourceProfile:binding.sourceSchemaVersion===165?ownerCustodyInterval165SourceProfile:binding.sourceSchemaVersion===164?custodyFeeReport164SourceProfile:binding.sourceSchemaVersion===163?ownerReference163SourceProfile:binding.sourceSchemaVersion===162?feeOriginal162SourceProfile:binding.sourceSchemaVersion===161?ownerFee161SourceProfile:binding.sourceSchemaVersion===160?ownerExternalMatch160SourceProfile:binding.sourceSchemaVersion===159?ownerExternalMatch159SourceProfile:binding.sourceSchemaVersion===158?ownerExternalEvidence158SourceProfile:binding.sourceSchemaVersion===157?ownerActualReturn157SourceProfile:binding.sourceSchemaVersion===156?ownerMoney156SourceProfile:binding.sourceSchemaVersion===155?ownerMoney155SourceProfile:binding.sourceSchemaVersion===154?ownerMoney154SourceProfile:null;
 require(profile&&(profile.registered||binding.sourceSchemaVersion===167&&profile===ownerWorkspace167SourceProfile)&&/^[a-f0-9]{40}$/.test(binding.appReleaseId)&&supplierWorkerReady===true);
 const last=binding.syntheticMigrationIdentity?.at(-1);
 require(binding.syntheticMigrationIdentity?.length===profile.sourceSchemaVersion&&last?.version===profile.migrationVersion&&last.name===profile.migrationName);
 require(createHash('sha256').update(JSON.stringify(binding.syntheticMigrationIdentity.map(row=>({version:row.version,name:row.name})))).digest('hex')===migrationIdentityDigests[profile.sourceSchemaVersion]);
 validateFinanceRuntimeConnection(webConnection,connectionString);
 const excluded=new Set(binding.sourceSchemaVersion===167||binding.sourceSchemaVersion===166||binding.sourceSchemaVersion===165||binding.sourceSchemaVersion===164||binding.sourceSchemaVersion===163||binding.sourceSchemaVersion===162||binding.sourceSchemaVersion===161||binding.sourceSchemaVersion===160||binding.sourceSchemaVersion===159||binding.sourceSchemaVersion===158?[]:binding.sourceSchemaVersion===157?['ownerExternalEvidence']:binding.sourceSchemaVersion===156?['ownerExternalEvidence','ownerActualReturns']:binding.sourceSchemaVersion===155?['ownerExternalEvidence','ownerActualReturns','ownerMoneyReports']:['ownerExternalEvidence','ownerActualReturns','ownerMoneyReports','periodCloseControls','closeWorkReviews']);
 if(binding.sourceSchemaVersion!==167&&binding.sourceSchemaVersion!==166&&binding.sourceSchemaVersion!==165&&binding.sourceSchemaVersion!==164&&binding.sourceSchemaVersion!==163&&binding.sourceSchemaVersion!==162&&binding.sourceSchemaVersion!==161&&binding.sourceSchemaVersion!==160&&binding.sourceSchemaVersion!==159)excluded.add('ownerExternalMatching');
 excluded.add('periodClosing');
 const features=validateFinanceRuntimeFeatures(Object.fromEntries(financeRuntimeFeatureNames.filter(name=>!excluded.has(name)).map(name=>[name,true])));
 return Object.freeze({connectionString,...features,...(binding.sourceSchemaVersion===167?{syntheticOwnerWorkspace167:true}:{} )});
}

