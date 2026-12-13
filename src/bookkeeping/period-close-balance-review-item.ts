import {customerUuid,customerDate,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason,parseFinanceAccountIdentity} from './finance-account-contract.ts';
import type {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
export const closeBalanceReviewRequirements=['debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit'] as const;
const states=['matched','kernel_verified','mismatch','unavailable','economic_violation'] as const;
function require(v:unknown):asserts v{if(!v)throw Error('CLOSE_BALANCE_REVIEW_REQUIRED');}
export function parseCloseBalanceReviewItem(v:unknown,id:string){
 require(exact(v,['accountId','code','name','accountType','normalSide','controlKind','reportRole','requirement','bookCents','sourceState','asOfOn'])&&customerUuid(id)&&v.accountId===id&&financeAccountReviewReason(v.name)&&[...v.name].length<=200&&closeBalanceReviewRequirements.some(r=>r===v.requirement)&&typeof v.bookCents==='string'&&/^(0|-?[1-9][0-9]{0,79})$/.test(v.bookCents)&&states.some(r=>r===v.sourceState)&&customerDate(v.asOfOn));
 const identity=parseFinanceAccountIdentity({code:v.code,accountType:v.accountType,normalSide:v.normalSide,controlKind:v.controlKind,reportRole:v.reportRole});
 const expected=identity.controlKind==='tax_payable'?'tax_classification':identity.controlKind==='transfer_transit'?'transit':identity.accountType==='liability'?'debt_and_other_liabilities':'assets_and_prepaids';
 require(v.requirement===expected&&(identity.accountType==='asset'||identity.accountType==='liability')&&(identity.accountType==='liability'?[null,'debt','due_owner','tax_payable']:[null,'fixed_asset','accumulated_depreciation','prepaid','transfer_transit']).includes(identity.controlKind)&&(v.sourceState==='kernel_verified')===(identity.controlKind==='tax_payable'));
 return Object.freeze({accountId:id,code:identity.code,name:v.name,accountType:identity.accountType,normalSide:identity.normalSide,controlKind:identity.controlKind,reportRole:identity.reportRole,requirement:v.requirement as typeof closeBalanceReviewRequirements[number],bookCents:v.bookCents,sourceState:v.sourceState as typeof states[number],asOfOn:v.asOfOn});
}
export function closeBalanceReviewItem(row:ReturnType<typeof parsePeriodCloseBalanceControls>['rows'][number],asOfOn:string){return parseCloseBalanceReviewItem({accountId:row.accountId,code:row.code,name:row.name,accountType:row.accountType,normalSide:row.normalSide,controlKind:row.controlKind,reportRole:row.reportRole,requirement:row.requirement,bookCents:row.bookCents,sourceState:row.sourceState,asOfOn},row.accountId);}
