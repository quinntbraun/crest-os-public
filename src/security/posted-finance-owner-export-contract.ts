export const ownerWorkspace167FinanceExportProfile='crest.posted-finance-source.v36';
export const custodyIntervalReviewFinanceExportProfile='crest.posted-finance-source.v35';
export const ownerReferenceFinanceExportProfile='crest.posted-finance-source.v34';
export const ownerFeeFinanceExportProfile='crest.posted-finance-source.v33';
export const ownerExternalMatchCorrectionFinanceExportProfile='crest.posted-finance-source.v32';
export const ownerMoneyFinanceExportProfile='crest.posted-finance-source.v28';
export const ownerActualReturnFinanceExportProfile='crest.posted-finance-source.v29';
export const ownerExternalEvidenceFinanceExportProfile='crest.posted-finance-source.v30';
export const ownerExternalMatchFinanceExportProfile='crest.posted-finance-source.v31';
export function postedFinanceIncludesWorkbook(profile:unknown){return profile===ownerWorkspace167FinanceExportProfile||profile===custodyIntervalReviewFinanceExportProfile||profile===ownerReferenceFinanceExportProfile||profile===ownerFeeFinanceExportProfile||profile===ownerExternalMatchCorrectionFinanceExportProfile||profile===ownerMoneyFinanceExportProfile||profile===ownerActualReturnFinanceExportProfile||profile===ownerExternalEvidenceFinanceExportProfile||profile===ownerExternalMatchFinanceExportProfile;}
export function isPostedFinanceExportProfile(value:unknown):value is string{return typeof value==='string'&&/^crest[.]posted-finance-source[.]v(?:[7-9]|1[0-9]|2[0-9]|3[0123456])$/.test(value);}
export const postedFinanceExportPath='/api/business/exports/posted-finance';
export const postedFinanceExportName='crest-posted-finance.zip';
export const postedFinanceExportLimit=8*1024*1024;
export const postedFinanceExportProfile='crest.posted-finance-source.v7';
export const excessReceiptExportProfile='crest.posted-finance-source.v8';
export const excessReturnExportProfile='crest.posted-finance-source.v9';
export const tipReturnExportProfile='crest.posted-finance-source.v10';
export const collectionFailureExportProfile='crest.posted-finance-source.v11';
export const refundTransferExportProfile='crest.posted-finance-source.v12';
export const directReceiptTipExportProfile='crest.posted-finance-source.v13';
export const refundTransferFeeExportProfile='crest.posted-finance-source.v14';
export const collectionFailureRecreditExportProfile='crest.posted-finance-source.v15';
export const collectionFailureGroupedRecreditExportProfile='crest.posted-finance-source.v16';

export const restoredTipExportProfile='crest.posted-finance-source.v17';
export const openingWorksheetExportProfile='crest.posted-finance-source.v18';

export const supplierPayablesExportProfile='crest.posted-finance-source.v23';
export const openingPostedFinanceExportProfile='crest.posted-finance-source.v24';
export const supplierBillDraftsExportProfile='crest.posted-finance-source.v22';
export const statementMatchDraftsExportProfile='crest.posted-finance-source.v21';
export const openingReceivablesExportProfile='crest.posted-finance-source.v20';
export const statementStagingExportProfile='crest.posted-finance-source.v19';

export function postedFinanceProfileForSchema(sourceSchemaVersion:number){
 if(sourceSchemaVersion===167)return ownerWorkspace167FinanceExportProfile;
 if((sourceSchemaVersion===165||sourceSchemaVersion===166))return custodyIntervalReviewFinanceExportProfile;
 if((sourceSchemaVersion===163||sourceSchemaVersion===164))return ownerReferenceFinanceExportProfile;
 if(sourceSchemaVersion===161||sourceSchemaVersion===162)return ownerFeeFinanceExportProfile;
 if(sourceSchemaVersion===160)return ownerExternalMatchCorrectionFinanceExportProfile;
 if(sourceSchemaVersion===159)return ownerExternalMatchFinanceExportProfile;
 if(sourceSchemaVersion===158)return ownerExternalEvidenceFinanceExportProfile;
 if(sourceSchemaVersion===157)return ownerActualReturnFinanceExportProfile;
 if(sourceSchemaVersion===153||sourceSchemaVersion===154||sourceSchemaVersion===155||sourceSchemaVersion===156)return ownerMoneyFinanceExportProfile;
 if(sourceSchemaVersion===150)return 'crest.posted-finance-source.v27';
 if(sourceSchemaVersion===148||sourceSchemaVersion===149)return 'crest.posted-finance-source.v26';
 if(sourceSchemaVersion===147)return 'crest.posted-finance-source.v25';
 if(sourceSchemaVersion===144||sourceSchemaVersion===145||sourceSchemaVersion===146)return openingPostedFinanceExportProfile;
 const schema=financePostingSchema(sourceSchemaVersion);
 if(!Number.isSafeInteger(sourceSchemaVersion)||schema===undefined||schema<89||schema>109)throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 return schema>=109?supplierPayablesExportProfile:schema>=108?supplierBillDraftsExportProfile:schema>=107?statementMatchDraftsExportProfile:schema>=105?openingReceivablesExportProfile:schema>=103?statementStagingExportProfile:schema>=102?openingWorksheetExportProfile:schema>=101?restoredTipExportProfile:schema>=100?collectionFailureGroupedRecreditExportProfile:schema>=99?collectionFailureRecreditExportProfile:schema>=98?refundTransferFeeExportProfile:schema>=97?directReceiptTipExportProfile:schema>=96?refundTransferExportProfile:schema>=95?collectionFailureExportProfile:schema>=94?tipReturnExportProfile:schema>=93?excessReturnExportProfile
  :schema>=91?excessReceiptExportProfile:postedFinanceExportProfile;
}
import {financePostingSchema} from '../bookkeeping/finance-posting-schema.ts';
