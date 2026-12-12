'use client';
import type {customerDraftFieldIssues} from '../../customer/customer-contract';
const controls={displayName:'customer-name',phone:'phone',email:'email',contactPreference:'preference',notes:'notes',customerSince:'customer-since',archiveReason:'archive-reason'} as const;
export function CustomerDraftIssue({message,issues}:{message:string;issues:ReturnType<typeof customerDraftFieldIssues>}){
 if(!message)return null;
 const field=Object.keys(controls).find(key=>issues[key as keyof typeof controls]) as keyof typeof controls|undefined,id=field?controls[field]:null;
 return <p className="field-help" role="status">{id?<a href={'#'+id} onClick={event=>{event.preventDefault();const control=document.getElementById(id);const details=control?.closest('details');if(details)details.open=true;control?.focus();}}>{message}</a>:message}</p>;
}
