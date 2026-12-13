import {describe,expect,it,vi} from 'vitest';
import {completeSources, verifyDistance, verifyLedger} from '../../src/reports/complete-sources';
import type {ActivityReport,ActivitySource,ActivityRequest} from '../../src/reports/owner-activity';
import {summaryRequest} from '../../src/reports/owner-activity';
import {indicators} from '../../src/reports/owner-metrics';

const id=(n:number)=>'12345678-1234-1234-1234-'+String(n).padStart(12,'0');
const date='2026-01-03';
const summary:ActivityReport={
  ...summaryRequest('2026-01-01',date),version:1,businessId:id(1),currency:'USD',timeZone:'UTC',asOf:date,
  observedAt:'2026-02-01T01:00:00.000000Z',coverageStart:null,openingIncluded:false,postedEvents:'0',
  snapshot:'a'.repeat(64),totals:{createdCustomers:'501'},totalRows:'0',rows:[],
};
const source=(index:number):ActivitySource=>({id:id(index),amount:'1',day:date,label:'Synthetic',kind:'customer',details:{}});
const records=Array.from({length:501},(_,i)=>source(i));
const page=(filter:ActivityRequest)=>({...summary, ...filter,snapshot:summary.snapshot,totalRows:'501',rows:records.slice(filter.offset,filter.offset+500)});
const read=(changes:Partial<ActivityReport>={},signal=new AbortController().signal)=>completeSources(summary,'createdCustomers',
  async filter=>filter.offset===0?page(filter):{...page(filter),...changes},signal,vi.fn());

describe('consistent report downloads',()=>{
  it('includes the final partial page once',async()=>{
    expect(await read()).toEqual(records);
  });
  it.each([
    {businessId:id(3)},{timeZone:'America/New_York'},{snapshot:'3'.repeat(64)},{totalRows:'500'},
    {rows:[]},{rows:[records[0]]},{rows:[{...records[500],amount:'10'}]},{totals:{createdCustomers:'500'}},
    {postedEvents:'1',coverageStart:'2025-01-01'}, {openingIncluded:true},
  ])('rejects a changed or truncated continuation %#',async changed=>{
    await expect(read(changed as Partial<ActivityReport>)).rejects.toThrow();
  });
  it('checks cancellation before fetching another page',async()=>{
    const controller=new AbortController();
    const read=vi.fn(async (filter:ActivityRequest)=>{controller.abort();return page(filter);});
    await expect(completeSources(summary,'createdCustomers',read,controller.signal,vi.fn())).rejects.toThrow();
    expect(read).toHaveBeenCalledTimes(1);
  });
  it('does not offset imbalances between unrelated entries or count openings as income',()=>{
    const line=(n:number,entry:string,kind:string,debit:string,credit:string,template='P01')=>({
      ...source(n),kind:'journal',details:{entry,debit,credit,accountType:kind,template},
    });
    const ledger=[line(1,'1','asset','45','0'),line(2,'1','revenue','0','45'),
      line(3,'2','expense','22','0'),line(4,'2','asset','0','22'),
      line(5,'3','revenue','20','0','P27'),line(6,'3','asset','0','20','P27')];
    const base={...summary,totals:{journalLines:'6',debitCents:'87',creditCents:'87',expenseCents:'22',revenueCents:'45',incomeCents:'23'}};
    expect(()=>verifyLedger(base,ledger)).not.toThrow();
    ledger[0]!.details.entry='2';
    expect(()=>verifyLedger(base,ledger)).toThrow();
  });
  it('counts a physical leg once and distinguishes estimates from confirmed distance',()=>{
    const trip=(n:number,status:string)=>({...source(n),kind:'trip',details:{leg:id(n),movement:'unclassified',actual:'0.0234',estimate:'0.3200',status}});
    const rows=[trip(1,'confirmed_actual'),trip(2,'estimated'),trip(3,'needs_review')];
    const report={...summary,totals:{trips:'3',actualDistance:'234',estimatedDistance:'3200',unclassifiedDistance:'3434'}};
    expect(()=>verifyDistance(report,rows)).not.toThrow();
    rows[1]!.details.leg=id(1);
    expect(()=>verifyDistance(report,rows)).toThrow();
  });
  it('qualifies contribution, active-hour value, repeat and lead metrics independently',()=>{
    const totals={completedJobs:'2',contributionJobs:'2',billedJobs:'2',reviewedJobs:'2',ticketCents:'20100',
      assignedCostCents:'20000',travelEstimateCents:'101',reviewedContributionCents:'-1',cohortMicros:'7200000000',
      leads:'4',duplicateLeads:'12',wonLeads:'3',openLeads:'1'};
    expect(indicators(totals)).toMatchObject({contribution:-1n,contributionPerHour:-1n,close:750n,repeat:null});
    expect(indicators({...totals,missingTiming:'1'})).toMatchObject({contribution:-1n,contributionPerHour:null});
    expect(indicators({...totals,contributionJobs:'1',missingCosts:'1'})).toMatchObject({contribution:null,contributionPerHour:null});
  });
});
