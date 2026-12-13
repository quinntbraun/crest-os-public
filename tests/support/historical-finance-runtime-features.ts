import {financeRuntimeFeatureNames} from './registered171-finance-features.ts';

// Historical authenticated scenarios select only features adopted at their source version.
const minimum:Readonly<Partial<Record<typeof financeRuntimeFeatureNames[number],number>>>=Object.freeze({ownerExternalMatching:159,ownerExternalEvidence:158,ownerActualReturns:157,ownerMoneyReports:156,ownerMoney:152,openingPostedReports:144,openingJournalCommands:145,periodCloseControls:146,businessTransfers:147,openingTransferSettlements:148,feeReports:150,feeAttribution:150,moneyAccountFees:150,embeddedTransferFees:150,embeddedReceiptFees:150,embeddedRefundFees:150,closeWorkReviews:150});
export function historicalFinanceRuntimeFeatures(version:144|150|153){
 return financeRuntimeFeatureNames.filter(name=>(minimum[name]??138)<=version);
}
