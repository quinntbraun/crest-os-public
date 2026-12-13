import {ownerWorkspace167BusinessSourceInventory} from './owner-workspace167-source-columns.ts';
import {ownerWorkspace167FinanceProfile} from './opening-posted-finance-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from './owner-custody-interval-review-source-columns.ts';
import {custodyIntervalReviewFinanceProfile} from './opening-posted-finance-source.ts';
import {ownerExternalAliasBusinessSourceInventory} from './owner-external-alias-source-columns.ts';
import {ownerReferenceFinanceProfile} from './opening-posted-finance-source.ts';
import {ownerMixedFeeBusinessSourceInventory} from './owner-mixed-fee-source-columns.ts';
import {ownerFeeFinanceProfile} from './opening-posted-finance-source.ts';
import 'server-only';
import {formatDeclaredSourceWorkbook} from '../security/current-business-source-workbook.ts';
import {readCurrentBusinessCsv} from '../security/current-business-source-csv.ts';
import {ownerOpeningBusinessSourceInventory} from './owner-opening-source-columns.ts';
import {ownerExternalMatchBusinessSourceInventory} from './owner-external-match-source-columns.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from './owner-external-evidence-source-columns.ts';
import {ownerActualReturnBusinessSourceInventory} from './owner-actual-return-source-columns.ts';
import {verifyOpeningPostedFinanceSource,ownerMoneyFinanceProfile,ownerActualReturnFinanceProfile,ownerExternalEvidenceFinanceProfile,ownerExternalMatchFinanceProfile,ownerExternalMatchCorrectionFinanceProfile} from './opening-posted-finance-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
type File=Readonly<{name:string;content:string}>;
// The workbook is an exact-text companion to the verified CSV package. Keep its
// oversized-cell coverage beside the original CSVs; this is not a full backup.
function formatWorkbook(manifestText:string,files:readonly File[],businessId:string,appReleaseId:string,sourceSchemaVersion:152|153|154|155|156|157|158|159|160|161|162|163|164|165|166|167|168|169){
 const verified=verifyOpeningPostedFinanceSource(manifestText,files,businessId);
 if(verified.profile!==((sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?ownerWorkspace167FinanceProfile:(sourceSchemaVersion===165||sourceSchemaVersion===166)?custodyIntervalReviewFinanceProfile:(sourceSchemaVersion===163||sourceSchemaVersion===164)?ownerReferenceFinanceProfile:(sourceSchemaVersion===161||sourceSchemaVersion===162)?ownerFeeFinanceProfile:sourceSchemaVersion===160?ownerExternalMatchCorrectionFinanceProfile:sourceSchemaVersion===159?ownerExternalMatchFinanceProfile:sourceSchemaVersion===158?ownerExternalEvidenceFinanceProfile:sourceSchemaVersion===157?ownerActualReturnFinanceProfile:ownerMoneyFinanceProfile)||!/^[a-f0-9]{40}$/.test(appReleaseId))throw Error('OWNER_MONEY_WORKBOOK_SOURCE_REQUIRED');
 const manifest=parseRecoveryJson(manifestText) as {sourceSchemaVersion:number;snapshotToken:string;observedAt:string;recordCount:number};
 if(manifest.sourceSchemaVersion!==sourceSchemaVersion)throw Error('OWNER_MONEY_WORKBOOK_SOURCE_REQUIRED');
 const content=new Map(files.map(file=>[file.name,file.content]));
 const dictionary=parseRecoveryJson(content.get('current_business_dictionary.json')!) as Record<string,{types:Record<string,string>;primaryKey:string[]}>;
 const escapes=parseRecoveryJson(content.get('current_business_escape_map.json')!) as Record<string,{row:number;column:string}[]>;
 const inventory=(sourceSchemaVersion===167||sourceSchemaVersion===168||sourceSchemaVersion===169)?ownerWorkspace167BusinessSourceInventory:(sourceSchemaVersion===165||sourceSchemaVersion===166)?ownerCustodyIntervalReviewBusinessSourceInventory:(sourceSchemaVersion===163||sourceSchemaVersion===164)?ownerExternalAliasBusinessSourceInventory:(sourceSchemaVersion===161||sourceSchemaVersion===162)?ownerMixedFeeBusinessSourceInventory:(sourceSchemaVersion===160||sourceSchemaVersion===159)?ownerExternalMatchBusinessSourceInventory:sourceSchemaVersion===158?ownerExternalEvidenceBusinessSourceInventory:sourceSchemaVersion===157?ownerActualReturnBusinessSourceInventory:ownerOpeningBusinessSourceInventory;
 const sources=inventory.map(source=>{
  const name=source.source.replace('.','_')+'.csv',metadata=dictionary[name]!;
  return {...source,types:metadata.types,primaryKey:metadata.primaryKey,rows:readCurrentBusinessCsv(content.get(name)!,source.columns,escapes[name]!)};
 });
 const capture={businessId,snapshotToken:manifest.snapshotToken,observedAt:manifest.observedAt,recordCount:manifest.recordCount,sources};
 return formatDeclaredSourceWorkbook(capture,inventory,{appReleaseId,sourceSchemaVersion});
}

export function formatOwnerMoneyFinanceWorkbook152(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,152);}
export function formatOwnerMoneyFinanceWorkbook153(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,153);}

export function formatOwnerMoneyFinanceWorkbook154(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,154);}

export function formatOwnerMoneyFinanceWorkbook155(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,155);}

export function formatOwnerMoneyFinanceWorkbook156(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,156);}

export function formatOwnerActualReturnFinanceWorkbook157(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,157);}

export function formatOwnerExternalEvidenceFinanceWorkbook158(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,158);}

export function formatOwnerExternalMatchFinanceWorkbook159(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,159);}

export function formatOwnerExternalMatchFinanceWorkbook160(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,160);}

export function formatOwnerFeeFinanceWorkbook161(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,161);}

export function formatFeeOriginalFinanceWorkbook162(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,162);}

export function formatOwnerReferenceFinanceWorkbook163(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,163);}

export function formatCustodyFeeReportFinanceWorkbook164(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,164);}

export function formatCustodyIntervalReviewFinanceWorkbook165(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,165);}

export function formatCustodyHistoryFinanceWorkbook166(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,166);}

export function formatOwnerWorkspaceFinanceWorkbook167(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,167);}

export function formatManagedProviderFinanceWorkbook168(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,168);}

export function formatManagedBackupFinanceWorkbook169(manifest:string,files:readonly File[],businessId:string,appReleaseId:string){return formatWorkbook(manifest,files,businessId,appReleaseId,169);}
