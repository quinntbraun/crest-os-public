import {isFinanceCents} from './finance-inclusive-charge.ts';

function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED_COST_CORRECTION_CAPACITY_REQUIRED');}
// Gross capacity alone cannot protect the original tax and net-cost portions.
export function verifyUnclassifiedCostCorrectionCapacity(original:Readonly<{cents:string;taxCents:string}>,reversals:readonly Readonly<{cents:string;taxCents:string}>[]){
 require(isFinanceCents(original.cents)&&original.cents!=='0'&&isFinanceCents(original.taxCents)&&BigInt(original.taxCents)<=BigInt(original.cents)&&Array.isArray(reversals)&&reversals.length<=10000);
 let tax=0n,net=0n;
 for(const reverse of reversals){require(isFinanceCents(reverse.cents)&&reverse.cents!=='0'&&isFinanceCents(reverse.taxCents)&&BigInt(reverse.taxCents)<=BigInt(reverse.cents));tax+=BigInt(reverse.taxCents);net+=BigInt(reverse.cents)-BigInt(reverse.taxCents);}
 require(tax<=BigInt(original.taxCents)&&net<=BigInt(original.cents)-BigInt(original.taxCents));
 return Object.freeze({reversedTaxCents:tax.toString(),reversedNetCents:net.toString(),remainingTaxCents:(BigInt(original.taxCents)-tax).toString(),remainingNetCents:(BigInt(original.cents)-BigInt(original.taxCents)-net).toString(),remainingBasisCents:(BigInt(original.cents)-tax-net).toString()});
}
