import {customerUuid} from '../customer/customer-contract';

// Discovery only. Never parse/display stored values, resolve a save, clear a
// reference or bypass a domain's fresh authentication and exact receipt checks.
const entries=[
 ['earlier-payments','Earlier payment or adjustment','/settings/accounts/earlier-payments'],
 ['reviewed-books','Reviewed book entry','/settings/accounts/books'],
 ['clearing','Deposit or settlement','/settings/accounts/clearing'],
 ['capital-recognition','Depreciation or prepaid expense recognition','/settings/accounts?view=unclassified'],
 ['unclassified-outflow','Unclassified outgoing money','/settings/accounts?view=unclassified'],
 ['unclassified-resolution','Unclassified money classification','/settings/accounts?view=unclassified'],
 ['period-closing','Month closing','/settings/accounts?view=reports'],
 ['period-reopening','Month reopening','/settings/accounts?view=reports'],
 ['period-close.count','Cash or check count','/settings/accounts?view=reports'],
 ['close-work-review','Month-end work review','/settings/accounts?view=reports'],
 ['owner-actual-return','Owner return receipt','/settings/accounts?view=reports'],
 ['owner-return-reversal','Owner return correction','/settings/accounts?view=reports'],
 ['owner-funding-edit','Owner funding correction','/settings/accounts?view=reports'],
 ['owner-capital-return','Owner capital return','/settings/accounts?view=reports'],
 ['owner-repayment','Owner repayment','/settings/accounts?view=reports'],
 ['owner-funded-fee','Owner-funded fee','/settings/accounts?view=reports'],
 ['money-account-fee','Account fee','/settings/accounts?view=reports'],
 ['fee-attribution','Fee allocation','/settings/accounts?view=reports'],
 ['business-transfer','Business transfer','/settings/accounts?view=reports'],
 ['receipt','Payment receipt','/schedule'],
 ['close-document-duplicate-review','Original file duplicate review','/settings/accounts?view=reports'],
 ['supplier-cancellation','Supplier duplicate cancellation','/settings/accounts?view=reports'],
 ['close-duplicate-review','Duplicate cost review','/settings/accounts?view=reports'],
 ['owner-custody-interval-review','Owner account period review','/settings/accounts?view=reports'],
 ['owner-external-alias','Reference link review','/settings/accounts?view=reports'],
 ['owner-external-match','Account transaction matching','/settings/accounts?view=reports'],
 ['owner-external-evidence','Personal-account evidence','/settings/accounts?view=reports'],
 ['finance-account','Account change','/settings/accounts?view=accounts'],
 ['finance-mapping','Account mapping','/settings/accounts/mappings'],
 ['finance-tax','Tax profile','/settings/accounts/tax'],
 ['finance-money-channel','Money channel','/settings/accounts/channels'],
 ['invoice-draft','Invoice draft','/schedule'],['invoice-issue','Invoice issue','/schedule'],
 ['direct-receipt','Payment receipt','/schedule'],['payment-correction','Payment correction','/schedule'],
 ['fund-application','Customer funds application','/customers'],['held-tip','Held tip allocation','/schedule'],
 ['invoice-credit','Invoice credit','/schedule'],['paid-invoice-credit','Paid invoice credit','/schedule'],
 ['expense-post','Posted expense','/expenses'],['excess-return','Excess payment return','/schedule'],
 ['tip-return','Tip return','/schedule'],['collection-failure','Collection failure','/schedule'],
 ['refund-transfer','Refund transfer','/schedule'],['service-refund','Service refund','/schedule'],
 ['collection-failure-recredit','Customer funds restoration','/customers'],
 ['grouped-payment-recredit','Grouped payment restoration','/customers'],
 ['supplier-bill-draft','Supplier bill draft','/expenses'],['supplier-posting','Supplier posting','/expenses'],
 ['reconciliation','Statement reconciliation','/settings/accounts?view=setup'],
] as const;
const scoped=[
 ['statement-stage.original','Statement import'],['opening-worksheet.original','Opening worksheet'],
 ['opening-ar.pending','Opening receivables'],['opening-funds.pending','Opening customer funds'],
 ['opening-payables.pending','Opening supplier balances'],['opening-allocations.pending','Opening bank items'],
 ['opening-balance-details.pending','Opening balance details'],
] as const;
export type FinancePendingItem=Readonly<{id:string;label:string;href:string}>;
type Inventory=Readonly<{state:'checked';items:readonly FinancePendingItem[]}>|Readonly<{state:'unavailable'}>;
export function financePendingInventory(storage:Pick<Storage,'length'|'key'|'getItem'>):Inventory{
 try{
  const items:FinancePendingItem[]=entries.filter(([key])=>storage.getItem('crest.'+key+'.pending-reference.v1')!==null)
   .map(([id,label,href])=>({id,label,href}));
  // Business-scoped keys are recognized structurally, without returning business
  // identities or reading their values. Multiple businesses collapse to one row.
  const length=storage.length;if(!Number.isSafeInteger(length)||length<0||length>10000)throw Error();
  const keys=new Set<string>();for(let i=0;i<length;i++){const key=storage.key(i);if(key!==null)keys.add(key);}
  if(keys.has('crest.opening-journal.pending-reference.v1'))items.push({id:'opening-journal',label:'Opening approval or posting',href:'/settings/accounts?view=setup'});
  if(keys.has('crest.opening-transfer.pending-reference.v1'))items.push({id:'opening-transfer',label:'Opening transfer settlement',href:'/settings/accounts?view=setup'});
  for(const [id,label] of scoped){const prefix='crest.'+id+'.v1.';
   if([...keys].some(key=>key.startsWith(prefix)&&customerUuid(key.slice(prefix.length))))items.push({id,label,href:'/settings/accounts?view=setup'});
  }
  return {state:'checked',items};
 }catch{return {state:'unavailable'};}
}
