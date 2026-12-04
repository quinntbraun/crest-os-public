import 'server-only';
import {parseOwnerFundingEdit,parseOwnerFundingEditReference} from './owner-funding-edit-contract.ts';
import {postOwnerFundingCorrection,lookupOwnerFundingCorrection,retireOwnerFundingCorrection} from './owner-funding-correction-command.ts';
import {postOwnerFundingRestoration,lookupOwnerFundingRestoration,retireOwnerFundingRestoration} from './owner-funding-restoration-command.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export async function saveOwnerFundingEdit(query:Query,args:unknown[],businessId:string,epoch:string,value:unknown){
 const input=parseOwnerFundingEdit(value);return input.direction==='contribution_to_obligation'?postOwnerFundingCorrection(query,args,businessId,epoch,input.save):postOwnerFundingRestoration(query,args,businessId,epoch,input.save);
}
export async function recoverOwnerFundingEdit(query:Query,args:unknown[],businessId:string,reviewEpoch:string,value:unknown,reason?:string){
 const input=parseOwnerFundingEditReference(value);
 const original=input.direction==='contribution_to_obligation'?await lookupOwnerFundingCorrection(query,args,businessId,input.reference):await lookupOwnerFundingRestoration(query,args,businessId,input.reference);
 if(reason===undefined||original.state==='committed'||original.state==='retired'||original.state==='conflict')return original;
 return input.direction==='contribution_to_obligation'?retireOwnerFundingCorrection(query,args,businessId,reviewEpoch,input.reference,reason):retireOwnerFundingRestoration(query,args,businessId,reviewEpoch,input.reference,reason);
}

