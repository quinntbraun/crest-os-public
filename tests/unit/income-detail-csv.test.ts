import {expect,it} from 'vitest';
import {parseRecordedIncomeStatementV3} from '../../src/bookkeeping/recorded-income-statement';
import {incomePdf, summarizeIncome} from '../../src/client/income-statement';
import {incomeDetailCsv} from '../../src/client/income-detail-csv';
import {prepareReportCsv} from '../../src/client/report-csv';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const data=[['service_revenue','4000','Service','1000'],['tips_revenue','4100','Tips','100'],['other_income','4200','Interest','10'],['discounts','4010','Discounts','-50'],['returns','4020','Returns','-25'],['expense','5000','Supplies','-200'],['expense','5010','Cost credit','50']];
 const rows=data.map(([section,code,name,cents],index)=>({section,accountId:id(index+2),code,name,active:index!==6,debitCents:BigInt(cents!)<0n?String(-BigInt(cents!)):'0',creditCents:BigInt(cents!)>0n?cents:'0',incomeCents:cents}));
 return parseRecordedIncomeStatementV3({schemaVersion:3,businessId:id(1),currency:'USD',timeZone:'America/Indiana/Indianapolis',observedAt:'2026-06-06T12:00:00.000000Z',fromOn:'2026-06-01',throughOn:'2026-06-06',coverageStart:'2026-06-01',coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates:[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27']},controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},rows,netIncomeCents:'885'},id(1),'2026-06-01','2026-06-06');
}
it('reconciles separate revenue and expense totals to the same posted net income, retaining contra-revenue and credit corrections',()=>{
 const report=fixture(), summary={...summarizeIncome(report),coverage:'Books incomplete',basis:'Invoice issue'};
 const revenue=incomeDetailCsv(summary,'revenue'),expenses=incomeDetailCsv(summary,'expenses');
 expect(revenue.rows.at(-1)?.at(-1)).toBe(1035n);expect(expenses.rows.at(-1)?.at(-1)).toBe(150n);
 expect(1035n-150n).toBe(BigInt(report.netIncomeCents));
 expect(revenue.rows.find(row=>row[2]==='4010')).toEqual(['Discounts',id(5),'4010','Discounts','Active',50n,0n,-50n,-50n]);
 expect(expenses.rows.find(row=>row[2]==='5010')).toEqual(['Expenses',id(8),'5010','Cost credit','Archived',0n,50n,50n,-50n]);
 expect(revenue.rows.some(row=>row[2]==='5000')).toBe(false);expect(expenses.rows.some(row=>row[2]==='4000')).toBe(false);
 expect(revenue.scope).toMatchObject({businessId:report.businessId,kind:'revenue',observedAt:report.observedAt,timeZone:report.timeZone,units:'USD'});
 expect(expenses.scope.filename).toBe('crest-expenses-2026-06-01-to-2026-06-06.csv');
 expect(revenue.rows[1]).toContain('Books incomplete');expect(expenses.rows[1]).toContain('Invoice issue');
});
it('preserves source IDs, exact large amounts, multiline text and formula protection in the sealed bytes',async()=>{
 const report = fixture(), row = report.rows[0]!;
 const otherIncome = BigInt(report.netIncomeCents) - BigInt(row.incomeCents);
 row.incomeCents = '9007199254740993';
 row.creditCents = row.incomeCents;
 row.name = '=SUM(A1:A2)\nCafé "Crest"';
 report.netIncomeCents = (BigInt(row.incomeCents) + otherIncome).toString();
 const csv=incomeDetailCsv(summarizeIncome(report),'revenue'),prepared=await prepareReportCsv(csv,AbortSignal.timeout(10000)),text=new TextDecoder().decode(prepared.bytes);
 expect(text).toContain('"9007199254740993"');expect(text).toContain('"\'=SUM(A1:A2)\nCafé ""Crest"""');expect(text).toContain(id(2));
 expect(prepared.metadata.kind).toBe('revenue');expect(prepared.metadata.observedAt).toBe(report.observedAt);
});
it('keeps an empty selected scope explicit and never changes the supplied posted snapshot',()=>{
 const report=fixture(),original=JSON.stringify(report);incomeDetailCsv(summarizeIncome(report),'revenue');incomeDetailCsv(summarizeIncome(report),'expenses');expect(JSON.stringify(report)).toBe(original);
 const empty=incomeDetailCsv({...summarizeIncome({...report,rows:[],netIncomeCents:'0'}),coverage:'No posted expense in this scope'},'expenses');expect(empty.rows.at(-1)?.at(-1)).toBe(0n);expect(empty.rows[1]).toContain('No posted expense in this scope');
});

it('keeps other reductions distinct from service revenue and ties each download to one observation', () => {
  const report = fixture();
  report.rows.push({
    section: 'other_contra_revenue', accountId: id(10), code: '4090', name: 'Other reductions',
    debitCents: '35', creditCents: '0', incomeCents: '-35', active: true,
  });
  report.netIncomeCents = '850';
  const summary = summarizeIncome(report);
  expect(summary).toMatchObject({netService: 925n, revenue: 1000n, expenses: 150n, netIncome: 850n});
  for (const [kind, cents, dollars] of [
    ['income', 850n, '$8.50'], ['revenue', 1000n, '$10.00'], ['expenses', 150n, '$1.50'],
  ] as const) {
    const csv = incomeDetailCsv(summary, kind);
    const pdf = incomePdf(summary, kind);
    expect(pdf.observedAt).toBe(report.observedAt);
    expect(pdf.observedAt).toBe(csv.scope.observedAt);
    expect(pdf.period).toBe(csv.scope.period);
    expect(pdf.coverage).toBe(csv.rows[1]![8]);
    expect(pdf.basis).toBe(csv.rows[1]![7]);
    expect(pdf.rows.at(-1)?.cells).toEqual([csv.rows.at(-1)?.[kind === 'income' ? 2 : 3], dollars]);
    expect(csv.rows.at(-1)?.at(-1)).toBe(cents);
    expect(csv.rows.slice(3).every(row => row.length === (kind === 'income' ? 7 : 9))).toBe(true);
  }
});

it('refuses a mismatched net result before rendering or exporting any figures', () => {
  expect(() => summarizeIncome({...fixture(), netIncomeCents: '884'})).toThrow('INCOME_TOTAL_REVIEW_REQUIRED');
});

it('preserves expense credits when expenses are negative for the period', () => {
  const report = fixture();
  const summary = summarizeIncome({...report, rows: [report.rows.at(-1)!], netIncomeCents: '50'});
  expect(summary.expenses).toBe(-50n);
  expect(incomeDetailCsv(summary, 'expenses').rows.at(-1)?.slice(-2)).toEqual([50n, -50n]);
  expect(incomePdf(summary, 'expenses').rows.at(-1)?.cells.at(-1)).toBe('-$0.50');
});
