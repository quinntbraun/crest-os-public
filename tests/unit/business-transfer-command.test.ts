import {describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {saveBusinessTransfer,recoverBusinessTransfer} from '../../src/bookkeeping/business-transfer-command.ts';
import {parseBusinessTransferSaveRequest,parseBusinessTransferOutcome} from '../../src/bookkeeping/business-transfer-command-contract.ts';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),epoch=id(2);
const authority=()=>[Buffer.alloc(32,1),id(3),id(4),'https://auth.example.test',id(5),id(6),new Date('2026-11-26T12:00:00Z'),business];
function request(){const operation={operationId:id(7),recoveryEpoch:epoch,transferId:id(8),legId:id(9)};return {operation,body:{transferId:operation.transferId,legId:operation.legId,kind:'same_day',actualOn:'2026-06-01',originChannelId:id(10),destinationChannelId:id(11),originVersion:'1',destinationVersion:'1',grossCents:'50000',netCents:'49000',feeState:'confirmed',feeCents:'1000',feeConfirmation:'Confirmed withheld transfer fee',feeExpectationCents:null,expectedRemainingCents:null,outflowEvidence:{namespace:'statement',id:'CaseSensitive-OUT',rawReference:'Original withdrawal',confirmation:'Settled withdrawal'},inflowEvidence:{namespace:'statement',id:'CaseSensitive-IN',rawReference:'Original deposit',confirmation:'Settled deposit'},settlementEvidence:{reference:'Original settlement document',sha256:'a'.repeat(64)},reason:'Moving business money'}};}
function outcome(input:ReturnType<typeof request>){const b=input.body,o=input.operation;return {state:'committed',receipt:{schemaVersion:1,businessId:business,transferId:o.transferId,legId:o.legId,operationId:o.operationId,kind:b.kind,actualOn:b.actualOn,grossCents:b.grossCents,netCents:b.netCents,feeState:b.feeState,feeCents:b.feeCents,eventId:id(12),remainingTransitCents:'0'}};}
describe('trusted transfer command boundary',()=>{
 it('seals the original operation and body before an asynchronous save',async()=>{
  const input=request(),expected=outcome(input);let finish!:(value:unknown)=>void;const calls:{sql:string;values:unknown[]}[]=[];
  const query=(sql:string,values:unknown[])=>{calls.push({sql,values});return new Promise(resolve=>{finish=resolve;});};
  const saving=saveBusinessTransfer(query,authority(),business,epoch,input);input.body.grossCents='1';input.body.outflowEvidence.id='Changed after submit';input.operation.operationId=id(99);finish(expected);
  expect(await saving).toEqual(expected);expect(calls).toHaveLength(1);expect(calls[0]!.values[9]).toBe(id(7));const body=JSON.parse(calls[0]!.values[10] as string);expect(body.grossCents).toBe('50000');expect(body.outflowEvidence.id).toBe('CaseSensitive-OUT');
 });
 it('keeps a lost database response unknown and never retries it',async()=>{
  let calls=0;const interrupted=Error('SYNTHETIC_RESPONSE_LOST');
  await expect(saveBusinessTransfer(async()=>{calls++;throw interrupted;},authority(),business,epoch,request())).rejects.toBe(interrupted);expect(calls).toBe(1);
 });
 it('refuses stale recovery authority before submitting anything',async()=>{
  let calls=0;await expect(saveBusinessTransfer(async()=>{calls++;},authority(),business,id(90),request())).rejects.toThrow('BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED');expect(calls).toBe(0);
 });
 it('refuses a balanced response for a different amount or original operation',async()=>{
  const input=request(),wrong=outcome(input);wrong.receipt.netCents='48000';wrong.receipt.feeCents='2000';
  await expect(saveBusinessTransfer(async()=>wrong,authority(),business,epoch,input)).rejects.toThrow('BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED');
  const foreign=outcome(input);foreign.receipt.operationId=id(99);await expect(saveBusinessTransfer(async()=>foreign,authority(),business,epoch,input)).rejects.toThrow('BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED');
 });
 it('requires exact decimal cents and explicitly confirmed fee arithmetic',()=>{
  const input=request();expect(()=>parseBusinessTransferSaveRequest({...input,body:{...input.body,grossCents:50000}})).toThrow();expect(()=>parseBusinessTransferSaveRequest({...input,body:{...input.body,feeState:'unconfirmed'}})).toThrow();expect(()=>parseBusinessTransferSaveRequest({...input,body:{...input.body,journal:[]}})).toThrow();
 });
 it('distinguishes an absent original from an older recovery epoch without resaving',async()=>{
  const input=request();let calls=0;const result=await recoverBusinessTransfer(async()=>{calls++;return {state:'review_required'};},authority(),business,id(99),input.operation);expect(result.state).toBe('review_required');expect(calls).toBe(1);
  expect(()=>parseBusinessTransferOutcome({state:'absent'},business,input.operation,id(99),'lookup')).toThrow();expect(()=>parseBusinessTransferOutcome({state:'absent'},business,input.operation,epoch,'save')).toThrow();
 });
});
