import type {parseFeeTrialBalanceV13} from '../bookkeeping/fee-report-contract.ts';
import type {parseUnclassifiedTrialBalanceV16} from '../bookkeeping/unclassified-report-contract.ts';
import type {parseUnclassifiedJournalV21} from '../bookkeeping/fee-journal-report-contract.ts';
import type {parseOwnerMoneyTrialBalanceV14} from '../bookkeeping/owner-money-report-contract.ts';
import type {parseOwnerActualReturnTrialBalanceV15} from '../bookkeeping/owner-money-report-contract.ts';
import type {parseOwnerActualReturnJournalV20} from '../bookkeeping/fee-journal-report-contract.ts';
import type {parseOwnerMoneyJournalV19} from '../bookkeeping/fee-journal-report-contract.ts';
import type {parseFeeJournalV18} from '../bookkeeping/fee-journal-report-contract.ts';
import type {parseFictionalTrialBalanceV12} from '../bookkeeping/opening-posted-report-contract.ts';
import type {parseFictionalJournalV17} from '../bookkeeping/opening-journal-report-contract.ts';
import type {parseOpeningLedgerSource} from '../bookkeeping/opening-ledger-source-contract.ts';
import {expenseDollars} from '../bookkeeping/expenses/expense-contract.ts';
import {unresolvedReportWarning} from './unclassified-report-warning.ts';
export function openingLedgerMoney(cents:string){
 if(!/^(0|-?[1-9][0-9]*)$/.test(cents))throw Error('LEDGER_AMOUNT_REQUIRED');
 const negative=cents.startsWith('-');return(negative?'−$':'$')+expenseDollars(negative?cents.slice(1):cents);
}
type Balance=ReturnType<typeof parseFictionalTrialBalanceV12>|ReturnType<typeof parseFeeTrialBalanceV13>|ReturnType<typeof parseOwnerMoneyTrialBalanceV14>|ReturnType<typeof parseOwnerActualReturnTrialBalanceV15>|ReturnType<typeof parseUnclassifiedTrialBalanceV16>;
type Journal=ReturnType<typeof parseFictionalJournalV17>|ReturnType<typeof parseFeeJournalV18>|ReturnType<typeof parseOwnerMoneyJournalV19>|ReturnType<typeof parseOwnerActualReturnJournalV20>|ReturnType<typeof parseUnclassifiedJournalV21>;
type Source=Extract<ReturnType<typeof parseOpeningLedgerSource>,{state:'ready'}>;
export const openingKindLabels:Record<string,string>={bank:'Bank balance',wallet:'Wallet balance',cash:'Cash',checks:'Undeposited checks',
 transfer_transit:'Transfer in transit',owner_custody:'Business funds held by owner',receivable:'Customer balance',customer_funds:'Customer deposit',
 supplier_payable:'Vendor bill',tax_liability:'Tax liability',debt:'Debt',due_owner:'Amount owed to owner',equipment_cost:'Equipment cost',
 accumulated_depreciation:'Accumulated depreciation',prepaid:'Prepaid cost',other_asset:'Other asset',other_liability:'Other liability',opening_equity:'Starting equity'};
const eventLabels:Record<string,string>={invoice:'Invoice issued',payment:'Customer payment',fund_application:'Deposit applied',unapplication:'Payment allocation released',
 tip_realization:'Tip recorded',invoice_credit:'Invoice credit',service_refund:'Service refund',excess_return:'Unused funds returned',tip_return:'Tip returned',
 refund_transfer_adjustment:'Refund transfer adjustment',collection_failure:'Payment adjusted',collection_failure_recredit:'Payment restored',
 collection_failure_settlement:'Recovery recorded',posted_expense:'Expense recorded',supplier_payable:'Vendor bill recorded',supplier_settlement:'Vendor payment',business_transfer_leg:'Business transfer',opening_transfer_settlement:'Opening transfer settled',money_account_fee:'Bank or provider fee'};
export function journalSourceLabel(source:Journal['rows'][number]['source']){
 const classificationLabels:Record<string,string>={unclassified_outflow:'Withdrawal awaiting classification',unclassified_owner_distribution:'Withdrawal classified as personal use',unclassified_expense:'Withdrawal classified as business expense',unclassified_capital:'Withdrawal classified as equipment or prepaid cost',unclassified_bank_return:'Confirmed bank return',unclassified_payable_resolution:'Withdrawal applied to vendor bill',unclassified_transfer_dispatch:'Withdrawal classified as transfer',capital_recognition:'Depreciation or prepaid expense recognized'};
 if(classificationLabels[source.kind])return classificationLabels[source.kind]!;
 if(source.kind==='owner_actual_capital_return')return 'Owner capital received back';
 if(source.kind==='owner_settlement')return 'Owner money transfer';
 if(source.kind==='owner_funding_correction')return 'Owner funding classification';
 if(source.kind==='owner_capital_return_reversal')return 'Owner return correction';
 return 'componentKind' in source?'Opening · '+openingKindLabels[source.componentKind]:eventLabels[source.kind]??'Recorded transaction';
}
const coverage=(balance:Balance)=>(balance.coverage.openingBalancesIncluded?'Recorded ledger including opening balances':'Recorded ledger; no effective opening balances')+' '+unresolvedReportWarning(balance);
export function openingBalanceCsvRows(balance:Balance):string[][]{
 return [['As of','Time zone','Checked at','Coverage'],[balance.throughOn,balance.timeZone,balance.observedAt,coverage(balance)],
  ['Reconciliation verified',String(balance.coverage.reconciliationVerified)],[],
  ['Account ID','Code','Account','Debit cents','Credit cents','Balance cents'],
  ...balance.rows.map(row=>[row.accountId,row.code,row.name,row.debitCents,row.creditCents,row.balanceCents]),
  [],['Total debits',balance.totals.debitCents],['Total credits',balance.totals.creditCents]];
}
export function openingJournalCsvRows(journal:Journal):string[][]{
 return [['As of','Time zone','Checked at','Source snapshot','Coverage'],[journal.throughOn,journal.timeZone,journal.observedAt,journal.sourceSha256,'Listed journal page only'],
  ['More pages',String(journal.hasMore)],['Unclassified withdrawals',unresolvedReportWarning(journal)],[],
  ['Date','Account ID','Code','Account','Debit cents','Credit cents','Running balance cents','Line ID','Event ID','Operation ID','Recorded commit sequence','Template','Source kind','Source ID','Opening component ID','Opening source ID','Related records'],
  ...journal.rows.map(row=>[row.effectiveOn,row.accountId,row.code,row.name,row.debitCents,row.creditCents,row.runningBalanceCents,
   row.lineId,row.eventId,row.operationId,row.commitSequence,row.template,row.source.kind,row.source.id,
   'componentId' in row.source?row.source.componentId:'','sourceId' in row.source?row.source.sourceId:'',
   row.references.map(reference=>reference.kind+':'+reference.id).join(' | ')])];
}
export function openingSourceCsvRows(source:Source):string[][]{
 return [['Opening record','Value'],['Reference',source.reference],['Category',openingKindLabels[source.kind]!],['Cutover date',source.openedOn],
  ['Debit cents',source.debitCents],['Credit cents',source.creditCents],['Description',source.description??''],
  ['Component ID',source.componentId],['Cutover ID',source.cutoverId],['Original source ID',source.sourceId],
  ['Original item ID',source.sourceItemId??''],['Original source version',source.sourceVersion],['Source SHA256',source.sourceSha256],
  [],['Evidence reference','SHA256'],...source.documents.map(document=>[document.reference,document.sha256])];
}
