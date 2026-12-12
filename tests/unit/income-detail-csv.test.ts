import {expect,it} from 'vitest';
import {parseRecordedIncomeStatementV3} from '../../src/bookkeeping/recorded-income-statement';
import {incomeDetailCsv} from '../../src/client/income-detail-csv';
import {prepareReportCsv} from '../../src/client/report-csv';

const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
 const data=[['service_revenue','4000','Service','1000'],['tips_revenue','4100','Tips','100'],['other_income','4200','Interest','10'],['discounts','4010','Discounts','-50'],['returns','4020','Returns','-25'],['expense','5000','Supplies','-200'],['expense','5010','Cost credit','50']];
 const rows=data.map(([section,code,name,cents],index)=>({section,accountId:id(index+2),code,name,active:index!==6,debitCents:BigInt(cents!)<0n?String(-BigInt(cents!)):'0',creditCents:BigInt(cents!)>0n?cents:'0',incomeCents:cents}));
 return parseRecordedIncomeStatementV3({schemaVersion:3,businessId:id(1),currency:'USD',timeZone:'America/Indiana/Indianapolis',observedAt:'2026-06-06T12:00:00.000000Z',fromOn:'2026-06-01',throughOn:'2026-06-06',coverageStart:'2026-06-01',coverage:{complete:false,openingBalancesIncluded:true,reconciliationVerified:false,templates:[...Array.from({length:12},(_,i)=>'P'+String(i+1).padStart(2,'0')),'P14','P15','P27']},controls:{ledgerBalanced:true,receivablesTie:true,moneyMovementsTie:true,customerFundsTie:true,taxPayableTie:true,supplierPayablesTie:true,openingSourcesTie:true},rows,netIncomeCents:'885'},id(1),'2026-06-01','2026-06-06');
}
it('reconciles separate revenue and expense totals to the same posted net income, retaining contra-revenue and credit corrections',()=>{
 const report=fixture(),revenue=incomeDetailCsv(report,'revenue','Books incomplete','Invoice issue'),expenses=incomeDetailCsv(report,'expenses','Books incomplete','Invoice issue');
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
 const report=fixture(),row=report.rows[0]!;row.incomeCents='9007199254740993';row.creditCents=row.incomeCents;row.name='=SUM(A1:A2)\nCafé "Crest"';
 const csv=incomeDetailCsv(report,'revenue','Unverified','Posted records'),prepared=await prepareReportCsv(csv,AbortSignal.timeout(10000)),text=new TextDecoder().decode(prepared.bytes);
 expect(text).toContain('"9007199254740993"');expect(text).toContain('"\'=SUM(A1:A2)\nCafé ""Crest"""');expect(text).toContain(id(2));
 expect(prepared.metadata.kind).toBe('revenue');expect(prepared.metadata.observedAt).toBe(report.observedAt);
});
it('keeps an empty selected scope explicit and never changes the supplied posted snapshot',()=>{
 const report=fixture(),original=JSON.stringify(report);incomeDetailCsv(report,'revenue','Incomplete','Posted');incomeDetailCsv(report,'expenses','Incomplete','Posted');expect(JSON.stringify(report)).toBe(original);
 const empty=incomeDetailCsv({...report,rows:[],netIncomeCents:'0'},'expenses','No posted expense in this scope','Posted');expect(empty.rows.at(-1)?.at(-1)).toBe(0n);expect(empty.rows[1]).toContain('No posted expense in this scope');
});
