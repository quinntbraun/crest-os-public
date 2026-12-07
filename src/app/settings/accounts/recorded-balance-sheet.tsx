import { expenseDollars } from '../../../bookkeeping/expenses/expense-contract';
import { recordedBalanceSheet } from '../../../bookkeeping/recorded-balance-sheet';
import type { parseFictionalTrialBalance } from '../../../bookkeeping/trial-balance-contract';
import type {parseFictionalTrialBalanceV12} from '../../../bookkeeping/opening-posted-report-contract';
import type {parseFictionalTrialBalanceV11} from '../../../bookkeeping/supplier-payable-report-contract';
import { downloadFinanceHistory } from '../../../client/finance-accounts';
import {unresolvedReportWarning} from '../../../client/unclassified-report-warning';
import type {parseUnclassifiedTrialBalanceV16} from '../../../bookkeeping/unclassified-report-contract';
import styles from './screen.module.css';
import {FinancialReportHeader} from './financial-report-header';
import {ReportPdfDownload} from '../../report-pdf-download';
import {ReportCsvDownload} from '../../report-csv-download';

const usd = (cents: bigint) => cents < 0n ? '-$' + expenseDollars(String(-cents)) : '$' + expenseDollars(String(cents));
const legacyCoverage = 'Fictional posted records only. Opening balances, reconciliation and some costs are incomplete.';
const basis = 'Operational books · invoice-issued recognition';
const supplierBasis = 'Operational books · revenue at invoice issue and supplier costs when incurred';
const labels = { assets: 'Assets', liabilities: 'Liabilities', equity: 'Posted equity' } as const;

export function RecordedBalanceSheet({ balance, journalBusy, selectJournalAccount,stickyHeader=true,pdfAvailable=false }: {
  balance: ReturnType<typeof parseFictionalTrialBalance>|ReturnType<typeof parseFictionalTrialBalanceV11>|ReturnType<typeof parseFictionalTrialBalanceV12>|ReturnType<typeof parseUnclassifiedTrialBalanceV16>;
  journalBusy: boolean;
  selectJournalAccount: (id: string) => void;
  stickyHeader?:boolean;
  pdfAvailable?:boolean;
}) {
  const sheet = recordedBalanceSheet(balance);
  const openingAware='controls' in balance&&'openingSourcesTie' in balance.controls&&balance.controls.openingSourcesTie===true;
  const openingIncluded='coverage' in balance&&balance.coverage.openingBalancesIncluded;
  const coverage=(openingAware?(openingIncluded?'Includes opening balances and later recorded transactions. Recorded earnings are added to posted equity once. Reconciliation remains unverified.':'Recorded accounts through this date; no effective opening entry. Reconciliation remains unverified.'):legacyCoverage)+' '+unresolvedReportWarning(balance);
  const reportBasis = 'schemaVersion' in balance && typeof balance.schemaVersion==='number'&&balance.schemaVersion>=11 ? supplierBasis : basis;
  const sections = (Object.keys(labels) as (keyof typeof labels)[]).map(key => ({
    label: labels[key], ...sheet.sections[key],
  }));
  function csvRows() {
    return [
      ['Through date', 'Timezone', 'Currency', 'Observed UTC', 'Report version', 'First posting', 'Posted events', 'Basis', 'Coverage'],
      [balance.throughOn, balance.timeZone, balance.currency, balance.observedAt, String(sheet.schemaVersion),
        balance.coverageStart ?? '', balance.postedEventCount, reportBasis, coverage],
      [],
      ['Section', 'Account code', 'Account', 'Status', 'Balance cents'],
      ...sections.flatMap(({ label, lines, total }) => [
        ...lines.map(row => [label, row.code, row.name, row.active ? 'Active' : 'Archived', row.cents]),
        [label, '', 'Subtotal', '', total],
      ]),
      ['Equity', '', 'Accumulated recorded-book earnings', '', sheet.earnings],
      ['Equity', '', 'Total equity', '', sheet.totalEquity],
      ['Liabilities and equity', '', 'Total liabilities and equity', '', sheet.liabilitiesAndEquity],
    ];
  }
  function download() {
    downloadFinanceHistory((openingAware?'crest-balance-sheet-':'crest-fictional-balance-sheet-') + balance.throughOn + '.csv',csvRows());
  }
  return <details className="review-card">
    <summary>Balance sheet</summary>
    <section aria-label="Recorded balance sheet">
      <h3>Recorded balance sheet</h3>
      <FinancialReportHeader sticky={stickyHeader} period={<>Balance sheet · Through <time dateTime={balance.throughOn}>{balance.throughOn}</time></>}
        timeZone={balance.timeZone} observedAt={balance.observedAt} scopeLabel="Coverage incomplete"
        coverage={coverage} basis={reportBasis}
        details={balance.coverageStart&&<p className="field-help">First included posting {balance.coverageStart}.</p>}
        action={<>{pdfAvailable?<ReportCsvDownload reportName="balance sheet" label="Download balance sheet CSV" createReport={()=>({scope:{businessId:balance.businessId,kind:'balance_sheet',period:'Through '+balance.throughOn,observedAt:balance.observedAt,timeZone:balance.timeZone,filename:'crest-balance-sheet-'+balance.throughOn+'.csv',units:'USD'},rows:csvRows()})}/>:<button type="button" className="secondary" onClick={download}>Download balance sheet CSV</button>}
         <ReportPdfDownload reportName="balance sheet" available={pdfAvailable} createReport={()=>({businessId:balance.businessId,kind:'balance_sheet',title:'Balance sheet',period:'Through '+balance.throughOn,observedAt:balance.observedAt,timeZone:balance.timeZone,coverage,basis:reportBasis,units:'USD',filename:'crest-balance-sheet-'+balance.throughOn+'.pdf',columns:[{label:'Account',weight:5},{label:'Balance',weight:2,numeric:true}],
          rows:[...sections.flatMap(({label,lines,total})=>[...lines.map(row=>({cells:[row.code+' · '+row.name+(row.active?'':' (Archived)'),usd(row.cents)]})),{cells:[label+' subtotal',usd(total)],emphasis:true}]),{cells:['Accumulated recorded-book earnings',usd(sheet.earnings)]},{cells:['Total equity',usd(sheet.totalEquity)],emphasis:true},{cells:['Total liabilities and equity',usd(sheet.liabilitiesAndEquity)],emphasis:true}]})}/></>}/>
      <p className="field-help">Same snapshot as the trial balance. Select an account to review its journal entries.</p>
      <div className={styles.balanceScroll} role="region" aria-label="Balance sheet accounts" tabIndex={0}>
        <table className={styles.balanceTable}>
          <thead><tr><th scope="col">Account</th><th scope="col">Balance</th></tr></thead>
          {sections.map(({ label, lines, total }) => <tbody key={label}>
            <tr><th colSpan={2} scope="rowgroup">{label}</th></tr>
            {lines.map(row => <tr key={row.accountId}>
              <th scope="row">
                <button type="button" className="secondary" disabled={journalBusy} onClick={event => {
                  const disclosure=event.currentTarget.closest('details');
                  if(disclosure)disclosure.open=false;
                  selectJournalAccount(row.accountId);
                }}>
                  {row.code} · {row.name}
                </button>
                {!row.active && <small>Archived</small>}
              </th>
              <td>{usd(row.cents)}</td>
            </tr>)}
            <tr><th scope="row">Total {label.toLowerCase()}</th><td>{usd(total)}</td></tr>
          </tbody>)}
          <tfoot>
            <tr><th scope="row">Accumulated recorded-book earnings</th><td>{usd(sheet.earnings)}</td></tr>
            <tr><th scope="row">Total equity</th><td>{usd(sheet.totalEquity)}</td></tr>
            <tr><th scope="row">Total liabilities and equity</th><td>{usd(sheet.liabilitiesAndEquity)}</td></tr>
          </tfoot>
        </table>
      </div>
    </section>
  </details>;
}
