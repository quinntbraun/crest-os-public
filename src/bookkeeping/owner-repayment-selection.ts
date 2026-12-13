import {customerUuid} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
type Origin=Readonly<{id:string;ownerId:string;channelId?:unknown;effectiveOn:string;availableCents:string;slices:readonly Readonly<{offsetCents:string;cents:string}>[]}>;
// Choose only loaded, dated, explicitly reviewed sources. No substitute after submission.
export function selectOwnerRepaymentSources(obligation:Origin,funds:readonly Origin[],channel:Readonly<{id:string;ownerId:string}>,cents:string){
 if(!customerUuid(obligation.id)||obligation.ownerId!==channel.ownerId||!isFinanceCents(cents)||cents==='0'||BigInt(cents)>BigInt(obligation.availableCents))throw Error('OWNER_REPAYMENT_SELECTION_REQUIRED');
 function take(origins:readonly Origin[]){let remaining=BigInt(cents);const result:{id:string;offsetCents:string;cents:string}[]=[];
  for(const origin of [...origins].sort((a,b)=>a.effectiveOn.localeCompare(b.effectiveOn)||a.id.localeCompare(b.id))){for(const slice of origin.slices){if(remaining===0n)break;const count=BigInt(slice.cents)<remaining?BigInt(slice.cents):remaining;if(count<=0n||result.length>=256)throw Error('OWNER_REPAYMENT_SELECTION_REQUIRED');result.push({id:origin.id,offsetCents:slice.offsetCents,cents:count.toString()});remaining-=count;}if(remaining===0n)break;}
  if(remaining!==0n)throw Error('OWNER_REPAYMENT_FUNDING_REQUIRED');return result;
 }
 const selected=funds.filter(origin=>origin.ownerId===channel.ownerId&&origin.channelId===channel.id);
 return Object.freeze({obligationSlices:Object.freeze(take([obligation]).map(s=>Object.freeze({obligationId:s.id,offsetCents:s.offsetCents,cents:s.cents}))),custodySlices:Object.freeze(take(selected).map(s=>Object.freeze({lotId:s.id,offsetCents:s.offsetCents,cents:s.cents})))});
}
