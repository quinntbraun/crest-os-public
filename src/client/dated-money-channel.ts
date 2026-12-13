import {customerDate,customerUuid} from '../customer/customer-contract';
import type {MoneyChannel} from '../bookkeeping/finance-money-channel-contract';
type Page=Readonly<{rows:readonly MoneyChannel[];hasMore:boolean}>;
// Select the version effective on the observed date, including inactive versions.
// A later reactivation must never make an earlier inactive period look active.
export async function readDatedMoneyChannel(channelId:string,on:string,read:(before:string|null)=>Promise<Page>){
 if(!customerUuid(channelId)||!customerDate(on))throw Error('DATED_CHANNEL_REVIEW_REQUIRED');
 let before:string|null=null,priorDate:string|null=null;
 for(let page=0;page<400;page++){
  const result=await read(before);if(result.rows.length>25||result.hasMore&&result.rows.length!==25)throw Error('DATED_CHANNEL_REVIEW_REQUIRED');
  for(const row of result.rows){
   if(row.channelId!==channelId||priorDate!==null&&row.effectiveFrom>=priorDate||before!==null&&BigInt(row.version)!==BigInt(before)-1n)throw Error('DATED_CHANNEL_REVIEW_REQUIRED');
   if(row.effectiveFrom<=on)return row;
   before=row.version;priorDate=row.effectiveFrom;
  }
  if(!result.hasMore)break;
 }
 throw Error('DATED_CHANNEL_REVIEW_REQUIRED');
}
