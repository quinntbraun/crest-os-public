import {parseFinanceAccountIdentity,type FinanceAccountType} from './finance-account-contract.ts';
import {fixedFinanceMappingLabels,type FixedFinanceMappingPurpose} from './finance-mapping-contract.ts';

// The canonical chart supplies editable starting values only. Creating an
// account never approves a mapping, records an opening or connects a bank.
function preset(code:string,name:string,accountType:FinanceAccountType,reportRole:string,controlKind:string|null=null,
  purpose:FixedFinanceMappingPurpose|null=null) {
  const normalSide=reportRole==='contra_asset'?'credit':reportRole==='contra_equity'?'debit':
    accountType==='asset'||accountType==='expense'||accountType==='contra_revenue'?'debit':'credit';
  const identity=parseFinanceAccountIdentity({code,accountType,normalSide,controlKind,reportRole});
  return Object.freeze({name,identity,purpose});
}
const mapping=(code:string,purpose:FixedFinanceMappingPurpose,type:FinanceAccountType,control:string|null,role:string=purpose)=>
  preset(code,fixedFinanceMappingLabels[purpose],type,role,control,purpose);
const controlled=(code:string,key:FixedFinanceMappingPurpose,type:FinanceAccountType)=>
  mapping(code,key,type,key);
const expense=(code:string,name:string)=>preset(code,name,'expense','expense');

export const accountPresets=Object.freeze([
  preset('1000','Business checking','asset','money','bank'),
  mapping('1010','cash','asset','cash','money'),
  mapping('1020','checks','asset','checks','money'),
  preset('1030','Venmo balance','asset','money','wallet'),
  preset('1040','Cash App balance','asset','money','wallet'),
  preset('1050','PayPal balance','asset','money','wallet'),
  controlled('1060','transfer_transit','asset'),
  preset('1070','Business funds held by owner','asset','owner_custody','owner_custody'),
  preset('1090','Other verified wallet','asset','money','wallet'),
  mapping('1100','ar','asset','ar','receivable'),
  controlled('1120','other_receivable','asset'),
  controlled('1150','prepaid','asset'),
  controlled('1180','purchase_tax_recoverable','asset'),
  controlled('1190','suspense_outflow','asset'),
  controlled('1500','fixed_asset','asset'),
  mapping('1590','accumulated_depreciation','asset','accumulated_depreciation','contra_asset'),
  controlled('2000','customer_funds','liability'),
  preset('2100','Sales tax payable','liability','tax_payable','tax_payable'),
  controlled('2200','payable','liability'),
  controlled('2300','debt','liability'),
  controlled('2350','due_owner','liability'),
  controlled('2390','unidentified_inflow','liability'),
  mapping('3000','opening_equity','equity',null),
  mapping('3100','owner_contribution','equity',null),
  mapping('3200','owner_draw','equity',null,'contra_equity'),
  preset('3300','Prior equity adjustments','equity','prior_equity'),
  mapping('4000','service_revenue','revenue',null),
  mapping('4100','tips_revenue','revenue',null),
  mapping('4200','other_income','revenue',null),
  mapping('4300','disposal_gain','revenue',null),
  mapping('4900','discount','contra_revenue',null),
  mapping('4910','returns','contra_revenue',null),
  expense('5000','Chemicals and consumable supplies'),
  expense('5100','Fuel and business travel'),
  expense('5110','Vehicle operating and maintenance'),
  expense('5200','Small tools and equipment expense'),
  mapping('5300','fee','expense',null,'expense'),
  expense('5400','Software and communications'),
  expense('5500','Marketing'),
  expense('5600','Insurance'),
  expense('5700','Professional services'),
  expense('5800','Training and certification'),
  expense('5900','Workspace and storage'),
  expense('6000','Equipment repairs and maintenance'),
  expense('6100','Other identified business expense'),
  mapping('6200','depreciation_expense','expense',null,'expense'),
  mapping('6300','disposal_loss','expense',null,'expense'),
  expense('6400','Interest expense'),
]);

export function templateForMapping(purpose:string){
  return accountPresets.find(row=>row.purpose===purpose);
}
