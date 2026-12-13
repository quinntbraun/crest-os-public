import {openingBalanceDetailKinds} from '../../src/bookkeeping/opening-balance-details-contract.ts';
import {openingSourceAccountRules} from '../../src/bookkeeping/opening-source-account-rules.ts';
export const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export const doc={reference:'Fictional source only',sha256:'a'.repeat(64)};
export const boundary={cutoverOn:'2026-06-01',cutoverAt:'2026-06-01T00:00:00.000000Z'};
export function fixture(){
 const details={
  wallet:{channelId:id(501),channelVersion:'1',scope:'dedicated_business'},
  cash:{location:'Fictional cash box',countedAt:'2026-05-31T23:59:59.999999Z'},
  checks:{payer:'Fictional payer',checkReference:'Check A',receivedAt:'2026-05-31T16:00:00.000000Z',datedOn:'2026-05-31'},
  transfer_transit:{originAccountId:id(502),destinationAccountId:id(503),departedAt:'2026-05-31T16:00:00.000000Z',transferReference:'Transfer A',originalCents:'1000',creditedBeforeCutoverCents:'200',returnedBeforeCutoverCents:'100',feesBeforeCutover:[]},
  owner_custody:{ownerId:id(504),channelId:id(505),channelVersion:'1',scope:'business_only',basisEvidence:doc},
  tax_liability:{profileId:id(506),profileVersion:'1',jurisdiction:'Fictional jurisdiction',periodFrom:'2026-05-01',periodThrough:'2026-05-31',classificationEvidence:doc},
  debt:{lender:'Fictional lender',agreementReference:'Agreement A',principalEvidence:doc},
  due_owner:{ownerId:id(504),obligationReference:'Obligation A',basisEvidence:doc},
  equipment_cost:{assetId:id(507),description:'Fictional equipment',acquiredOn:'2025-01-01',historicalCostEvidence:doc,classificationEvidence:doc},
  accumulated_depreciation:{assetId:id(507),costItemId:id(9),calculationEvidence:doc},
  prepaid:{purpose:'Remaining prepaid benefit',paidOn:'2026-05-01',benefitFrom:'2026-05-01',benefitThrough:'2026-12-01',originalCents:'500',remainingBasisEvidence:doc},
  other_asset:{description:'Supported asset',basisEvidence:doc},other_liability:{description:'Supported liability',basisEvidence:doc},
 };
 const accounts=openingBalanceDetailKinds.map((kind,i)=>{const [accountType,normalSide,controlKind]=openingSourceAccountRules[kind];return {schemaVersion:1,id:id(100+i),currency:'USD',version:'1',name:kind,active:true,code:String(1000+i),accountType,normalSide,controlKind,reportRole:kind==='accumulated_depreciation'?'contra_asset':kind==='owner_custody'?'owner_custody':'balance_sheet'};});
 const input={schemaVersion:1,reason:'Retain fictional opening evidence',items:openingBalanceDetailKinds.map((kind,i)=>({itemId:id(i+1),kind,sourceNamespace:kind==='accumulated_depreciation'?'fixture.equipment_cost':'fixture.'+kind,externalId:kind==='accumulated_depreciation'?'equipment_cost':kind,accountId:accounts[i].id,accountVersion:'1',amountCents:kind==='transfer_transit'?'700':kind==='equipment_cost'?'30000':kind==='accumulated_depreciation'?'10000':'100',evidence:doc,detail:details[kind]})),reviews:openingBalanceDetailKinds.map(kind=>({kind,state:'source_recorded',evidence:doc,note:'Not financial approval'}))};
 return {input,accounts};
}
