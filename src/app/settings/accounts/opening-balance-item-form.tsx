'use client';
import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import type {FinanceAccount} from '../../../bookkeeping/finance-account-contract';
import type {MoneyChannel} from '../../../bookkeeping/finance-money-channel-contract';
import type {OpeningBalanceDetailItem,OpeningBalanceDetailKind} from '../../../bookkeeping/opening-balance-details-contract';
import {openingSourceAccountRules} from '../../../bookkeeping/opening-source-account-rules';
import {financeAccounts} from '../../../client/finance-accounts';
import {authentication} from '../../../client/authentication';
import {services} from '../../../client/services';
import {followUpCandidates,followUpWall} from '../../leads/follow-up-time';
import {OpeningEvidencePicker} from './opening-evidence-picker';
import {dollars,readEvidence,value} from './opening-worksheet-fields';
import styles from './screen.module.css';

type Document={reference:string;sha256:string};
export function balanceItemAmount(input:string){
 const parts=/^(-?)(0|[1-9][0-9]{0,16})(?:\.([0-9]{1,2}))?$/.exec(input);if(!parts)throw Error('EXACT_DOLLARS_REQUIRED');
 const absolute=BigInt(parts[2]!)*100n+BigInt((parts[3]??'').padEnd(2,'0'));if(absolute>9223372036854775807n)throw Error('AMOUNT_LIMIT');return (parts[1]?-absolute:absolute).toString();
}
function DollarField({name,label,initial}:{name:string;label:string;initial:string|null|undefined}){
 return <><label htmlFor={name}>{label}</label><input id={name} name={name} required inputMode="decimal" maxLength={21} defaultValue={dollars(initial??null)}/></>;
}
type Field=readonly [string,string,'text'|'date'|'instant'|'money'|'document'|'optional_document'|'account'];
const fields:Record<OpeningBalanceDetailKind,readonly Field[]>={
 wallet:[],owner_custody:[['basisEvidence','Business ownership evidence','document']],
 cash:[['location','Where the cash is kept','text'],['countedAt','Counted at','instant']],
 checks:[['payer','Payer','text'],['checkReference','Check reference','text'],['receivedAt','Received at','instant'],['datedOn','Date on the check','date']],
 transfer_transit:[['originAccountId','Transfer from','account'],['destinationAccountId','Transfer to','account'],['departedAt','Transfer departed at','instant'],['transferReference','Transfer reference','text'],['originalCents','Original transfer (USD)','money'],['creditedBeforeCutoverCents','Already credited before cutover (USD)','money'],['returnedBeforeCutoverCents','Already returned before cutover (USD)','money']],
 tax_liability:[['periodFrom','Tax period starts','date'],['periodThrough','Tax period ends','date'],['classificationEvidence','Tax classification evidence','optional_document']],
 debt:[['lender','Lender','text'],['agreementReference','Loan agreement reference','text'],['principalEvidence','Outstanding principal evidence','document']],
 due_owner:[['obligationReference','Obligation reference','text'],['basisEvidence','Business obligation evidence','document']],
 equipment_cost:[['description','Equipment description','text'],['acquiredOn','Acquired on','date'],['historicalCostEvidence','Original cost evidence','document'],['classificationEvidence','Capitalization classification evidence','optional_document']],
 accumulated_depreciation:[['calculationEvidence','Depreciation calculation evidence','document']],
 prepaid:[['purpose','What this prepaid cost covers','text'],['paidOn','Paid on','date'],['benefitFrom','Benefit starts','date'],['benefitThrough','Benefit ends','date'],['originalCents','Original prepaid amount (USD)','money'],['remainingBasisEvidence','Remaining benefit evidence','document']],
 other_asset:[['description','Asset description','text'],['basisEvidence','Asset basis evidence','document']],
 other_liability:[['description','Liability description','text'],['basisEvidence','Liability basis evidence','document']],
};
function InstantField({name,label,zone,initial}:{name:string;label:string;zone:string;initial:string|undefined}){
 const [wall,setWall]=useState(initial?followUpWall(initial,zone,true):'');
 const candidates=followUpCandidates(wall,zone,true),original=initial?.replace(/\.\d{6}Z$/,'.000000Z');
 return <><label htmlFor={name}>{label} ({zone})</label><input id={name} name={name} required type="datetime-local" step="1" value={wall} onChange={event=>setWall(event.target.value)}/>
  {wall&&candidates.length===0&&<p>This local time does not exist. Choose a time outside the daylight-saving change.</p>}
  {candidates.length>1&&<><label htmlFor={name+'-occurrence'}>Which occurrence of this time?</label><select id={name+'-occurrence'} name={name+'-occurrence'} required defaultValue={candidates.includes(original??'')?original:''}><option value="">Choose an occurrence</option>{candidates.map((instant,index)=><option key={instant} value={instant}>{index===0?'First':'Second'} occurrence · {instant.slice(11,19)} UTC</option>)}</select></>}
 </>;
}
export function readOpeningBalanceInstant(form:FormData,name:string,zone:string,initial:string|undefined){
 const wall=value(form,name),candidates=followUpCandidates(wall,zone,true),selected=candidates.length===1?candidates[0]:value(form,name+'-occurrence');
 const precise=wall.length===16?wall+':00':wall;
 if(initial&&precise===followUpWall(initial,zone,true)&&selected===initial.replace(/\.\d{6}Z$/,'.000000Z'))return initial;
 if(!selected||!candidates.includes(selected))throw Error('EXACT_LOCAL_TIME_REQUIRED');return selected;
}
function DocumentField({name,label,initial,optional=false}:{name:string;label:string;initial:Document|null|undefined;optional?:boolean}){
 const [included,setIncluded]=useState(initial!=null);
 return <div className={styles.openingGroup}>
  {optional&&<label><input type="checkbox" name={name+'-included'} checked={included} onChange={event=>setIncluded(event.target.checked)}/> I have {label.toLowerCase()}</label>}
  {(!optional||included)&&<OpeningEvidencePicker name={name} label={label} initial={initial}/>}
  {optional&&!included&&<p>Classification stays unresolved. Crest will not infer a tax or capitalization decision.</p>}
 </div>;
}
type Fee={id:string;initial:{reference:string;occurredAt:string;amountCents:string;evidence:Document}|undefined};
type TaxProfile={id:string;version:string;jurisdiction:string};
export function OpeningBalanceItemForm({kind,label,initial,identityLocked,items,accounts,channels,reviewerId,businessId,cutoverOn,zone,busy,onKeep,onCancel,onError}:{
 kind:OpeningBalanceDetailKind;label:string;initial:OpeningBalanceDetailItem|null;identityLocked:boolean;items:readonly OpeningBalanceDetailItem[];accounts:readonly FinanceAccount[];channels:readonly MoneyChannel[];reviewerId:string;businessId:string;cutoverOn:string;zone:string;busy:boolean;
 onKeep:(item:OpeningBalanceDetailItem)=>void;onCancel:()=>void;onError:(message:string)=>void;
}){
 const [itemId]=useState(()=>initial?.itemId??crypto.randomUUID()),[assetId]=useState(()=>initial?.kind==='equipment_cost'?initial.detail.assetId:crypto.randomUUID());
 const detail=(initial?.detail??{}) as Record<string,unknown>;
 const [channelId,setChannelId]=useState(()=>typeof detail.channelId==='string'?detail.channelId:'');
 const [costItemId,setCostItemId]=useState(()=>typeof detail.costItemId==='string'?detail.costItemId:'');
 const [fees,setFees]=useState<Fee[]>(()=>initial?.kind==='transfer_transit'?initial.detail.feesBeforeCutover.map(fee=>({id:crypto.randomUUID(),initial:fee})):[]);
 const [jurisdiction,setJurisdiction]=useState(()=>typeof detail.jurisdiction==='string'?detail.jurisdiction:'');
 const [taxScope,setTaxScope]=useState('tip'),[serviceChoices,setServiceChoices]=useState<readonly {id:string;name:string}[]>([]);
 const [profile,setProfile]=useState<TaxProfile|null>(()=>initial?.kind==='tax_liability'&&initial.detail.profileId?{id:initial.detail.profileId,version:initial.detail.profileVersion!,jurisdiction:initial.detail.jurisdiction}:null);
 const [looking,setLooking]=useState(false),[notice,setNotice]=useState('');
 const request=useRef<AbortController|null>(null);useEffect(()=>()=>request.current?.abort(),[]);
 const heading=useRef<HTMLLegendElement|null>(null);useEffect(()=>{heading.current?.focus();},[]);
 const rule=openingSourceAccountRules[kind],eligible=accounts.filter(account=>account.active&&account.accountType===rule[0]&&account.normalSide===rule[1]&&account.controlKind===rule[2]);
 const channelChoices=channels.filter(channel=>eligible.some(account=>account.id===channel.accountId)&&(kind==='wallet'?channel.kind==='wallet'&&channel.ownershipScope==='dedicated_business':channel.ownershipScope==='mixed_personal'));
 const selectedChannel=channelChoices.find(channel=>channel.channelId===channelId),costs=items.filter(item=>item.kind==='equipment_cost'),selectedCost=costs.find(item=>item.itemId===costItemId);
 async function findTax(loadServices=false){
  if(request.current)return;const controller=new AbortController();request.current=controller;setLooking(true);setNotice('');
  try{
   const context=await financeAccounts.context(controller.signal);if(context.businessId!==businessId||!context.openingBalanceDetails||!context.taxProfiles)throw Error('TAX_SETUP_REQUIRED');
   if(loadServices){
    const proof=await authentication.session(controller.signal),choices:{id:string;name:string}[]=[];let cursor:string|null=null;
    for(;;){const page=await services.list(businessId,{search:'',afterId:cursor,includeInactive:true,pageSize:50},proof,controller.signal);choices.push(...page.services.map(entry=>({id:entry.service.id,name:entry.content.name})));if(choices.length>2048)throw Error('SERVICE_LIMIT');if(!page.hasMore)break;cursor=page.services.at(-1)!.service.id;}
    controller.signal.throwIfAborted();setServiceChoices(choices);setNotice(choices.length?'Choose the service whose approved tax profile applies.':'No services are configured.');return;
   }
   const scope=taxScope==='tip'?{jurisdiction,applicability:'tip' as const,serviceId:null}:{jurisdiction,applicability:'service' as const,serviceId:taxScope};
   const result=await financeAccounts.taxPreview(context,scope,cutoverOn,'100','0',controller.signal);controller.signal.throwIfAborted();
   setProfile(result.profile?{id:result.profile.id,version:result.profile.version,jurisdiction:result.profile.jurisdiction}:null);
   setNotice(result.profile?'The configured profile for this cutover is linked. Its classification evidence still needs review.':'No tax profile is configured for this scope and cutover. Classification stays unresolved.');
  }catch{if(!controller.signal.aborted)setNotice('Crest could not load configured tax profiles. Check your sign-in and tax setup.');}
  finally{if(request.current===controller){request.current=null;setLooking(false);}}
 }
 function keep(event:FormEvent<HTMLFormElement>){
  event.preventDefault();try{
   const form=new FormData(event.currentTarget),next:Record<string,unknown>={};
   for(const [key,,type]of fields[kind]){
    const name='balance-item-'+key;
    next[key]=type==='money'?balanceItemAmount(value(form,name)):type==='instant'?readOpeningBalanceInstant(form,name,zone,detail[key] as string|undefined):type==='document'?readEvidence(form,name):type==='optional_document'?(form.has(name+'-included')?readEvidence(form,name):null):value(form,name);
   }
   let account=eligible.find(account=>account.id===value(form,'balance-item-account'));
   if(kind==='wallet'||kind==='owner_custody'){
    if(!selectedChannel)throw Error('CHANNEL_REQUIRED');account=eligible.find(account=>account.id===selectedChannel.accountId);
    Object.assign(next,{channelId:selectedChannel.channelId,channelVersion:selectedChannel.version,scope:kind==='wallet'?'dedicated_business':'business_only'});
    if(kind==='owner_custody')next.ownerId=selectedChannel.ownerActorId;
   }
   if(kind==='due_owner')next.ownerId=identityLocked&&initial?.kind==='due_owner'?initial.detail.ownerId:value(form,'balance-item-owner');
   if(kind==='equipment_cost')next.assetId=assetId;
   if(kind==='accumulated_depreciation'){if(selectedCost?.kind!=='equipment_cost')throw Error('COST_REQUIRED');Object.assign(next,{assetId:selectedCost.detail.assetId,costItemId:selectedCost.itemId});}
   if(kind==='tax_liability')Object.assign(next,{jurisdiction,profileId:profile?.id??null,profileVersion:profile?.version??null});
   if(kind==='transfer_transit')next.feesBeforeCutover=fees.map(fee=>({reference:value(form,fee.id+'-reference'),occurredAt:readOpeningBalanceInstant(form,fee.id+'-at',zone,fee.initial?.occurredAt),amountCents:balanceItemAmount(value(form,fee.id+'-amount')),evidence:readEvidence(form,fee.id+'-evidence')}));
   if(!account)throw Error('ACCOUNT_REQUIRED');
   const origin=kind==='accumulated_depreciation'?selectedCost:identityLocked?initial:null;
   const item={itemId,kind,sourceNamespace:origin?.sourceNamespace??value(form,'balance-item-source'),externalId:origin?.externalId??value(form,'balance-item-reference'),accountId:account.id,accountVersion:account.version,amountCents:balanceItemAmount(value(form,'balance-item-amount')),evidence:readEvidence(form,'balance-item-evidence'),detail:next};
   onKeep(item as OpeningBalanceDetailItem);
  }catch{onError('Check the account, amounts, dates and supporting documents. A transfer must match its remaining amount; depreciation must reference its original equipment cost.');}
 }
 return <form onSubmit={keep} aria-label={label+' item'}><fieldset className={styles.balanceReviewForm} disabled={busy||looking}>
  <legend ref={heading} tabIndex={-1}>{initial?'Edit':'Add'} {label.toLowerCase()}</legend>
  <p>Retain the original balance and its supporting evidence. Keeping changes adds them to this review; save the review to retain them.</p>
  {identityLocked&&<p>The original reference and linked owner, wallet or equipment identity are retained.</p>}
  {kind==='accumulated_depreciation'?<><label htmlFor="balance-item-cost">Equipment whose depreciation is recorded</label><select id="balance-item-cost" required value={costItemId} disabled={identityLocked} onChange={event=>setCostItemId(event.target.value)}><option value="">Choose recorded equipment</option>{costs.map(cost=><option key={cost.itemId} value={cost.itemId}>{cost.kind==='equipment_cost'?cost.detail.description:''} · {cost.externalId}</option>)}</select><p>The original equipment reference is shared with its depreciation. Record equipment cost first.</p></>:<>
   <input type="hidden" name="balance-item-source" value={initial?.sourceNamespace??'crest.opening.'+kind}/>
   <label htmlFor="balance-item-reference">Original reference</label><input id="balance-item-reference" name="balance-item-reference" required maxLength={200} readOnly={identityLocked} defaultValue={initial?.externalId}/>
  </>}
  {(kind==='wallet'||kind==='owner_custody')?<><label htmlFor="balance-item-channel">{kind==='wallet'?'Business wallet':'Business custody channel'}</label><select id="balance-item-channel" required value={channelId} disabled={identityLocked} onChange={event=>setChannelId(event.target.value)}><option value="">Choose a configured channel</option>{channelChoices.map(channel=><option key={channel.channelId} value={channel.channelId}>{channel.label}{channel.maskedSuffix?' · ending '+channel.maskedSuffix:''}</option>)}</select>{selectedChannel&&<p>Account: {eligible.find(account=>account.id===selectedChannel.accountId)?.name}</p>}{channelChoices.length===0&&<p>No compatible channel is configured for this cutover. Review Money channels first.</p>}</>:<><label htmlFor="balance-item-account">Account</label><select id="balance-item-account" name="balance-item-account" required defaultValue={initial?.accountId??''}><option value="">Choose an account</option>{eligible.map(account=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select>{eligible.length===0&&<p>No compatible account is configured. Add the appropriate account in Accounting first.</p>}</>}
  <DollarField name="balance-item-amount" label={kind==='debt'?'Principal still owed (USD)':kind==='accumulated_depreciation'?'Accumulated depreciation (USD)':kind==='prepaid'?'Remaining prepaid benefit (USD)':'Balance at cutover (USD)'} initial={initial?.amountCents}/>
  {kind==='wallet'&&<p>Enter a negative amount only when the dedicated business wallet has a negative balance. Crest will flag it for review.</p>}
  <DocumentField name="balance-item-evidence" label="Balance evidence" initial={initial?.evidence}/>
  {kind==='due_owner'&&<><label htmlFor="balance-item-owner">Who is owed this amount?</label><select id="balance-item-owner" name="balance-item-owner" required disabled={identityLocked} defaultValue={initial?.kind==='due_owner'?initial.detail.ownerId:''}><option value="">Choose the owner</option><option value={reviewerId}>You</option>{initial?.kind==='due_owner'&&initial.detail.ownerId!==reviewerId&&<option value={initial.detail.ownerId}>Previously recorded owner</option>}</select></>}
  {kind==='tax_liability'&&<>
   <label htmlFor="balance-item-jurisdiction">Tax jurisdiction</label><input id="balance-item-jurisdiction" required maxLength={200} value={jurisdiction} onChange={event=>{setJurisdiction(event.target.value);setProfile(null);}}/>
   <details><summary>Link a configured tax profile</summary><label htmlFor="balance-item-tax-scope">Profile scope</label><select id="balance-item-tax-scope" value={taxScope} onChange={event=>{setTaxScope(event.target.value);setProfile(null);}}><option value="tip">Tips</option>{serviceChoices.map(service=><option key={service.id} value={service.id}>{service.name}</option>)}</select><button type="button" className="secondary" onClick={()=>void findTax(true)}>Load service profile choices</button><button type="button" className="secondary" disabled={!jurisdiction.trim()} onClick={()=>void findTax()}>Find profile at cutover</button></details>
   <p>{profile?'A configured tax profile is linked.':'No tax profile linked. Classification stays unresolved.'}</p>
   {profile&&<button type="button" className="secondary" onClick={()=>setProfile(null)}>Leave tax profile unresolved</button>}
   {notice&&<p role="status">{notice}</p>}
  </>}
  {fields[kind].map(([key,fieldLabel,type])=>{
   const name='balance-item-'+key,initialValue=detail[key];
   if(type==='document'||type==='optional_document')return <DocumentField key={key} name={name} label={fieldLabel} initial={initialValue as Document|null|undefined} optional={type==='optional_document'}/>;
   if(type==='instant')return <InstantField key={key} name={name} label={fieldLabel} zone={zone} initial={initialValue as string|undefined}/>;
   if(type==='money')return <DollarField key={key} name={name} label={fieldLabel} initial={initialValue as string|undefined}/>;
   if(type==='account')return <div key={key}><label htmlFor={name}>{fieldLabel}</label><select id={name} name={name} required defaultValue={initialValue as string|undefined}><option value="">Choose an account</option>{accounts.filter(account=>account.active).map(account=><option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></div>;
   return <div key={key}><label htmlFor={name}>{fieldLabel}</label><input id={name} name={name} type={type==='date'?'date':'text'} required maxLength={type==='text'?200:undefined} defaultValue={initialValue as string|undefined}/></div>;
  })}
  {kind==='transfer_transit'&&<><h4>Fees already charged before cutover</h4><p>Enter actual documented fees. Crest will not turn an unexplained difference into a fee.</p>{fees.map((fee,index)=><fieldset className={styles.openingGroup} key={fee.id}><legend>Earlier transfer fee {index+1}</legend><label htmlFor={fee.id+'-reference'}>Fee reference</label><input id={fee.id+'-reference'} name={fee.id+'-reference'} required maxLength={200} defaultValue={fee.initial?.reference}/><InstantField name={fee.id+'-at'} label="Fee charged at" zone={zone} initial={fee.initial?.occurredAt}/><DollarField name={fee.id+'-amount'} label="Fee amount (USD)" initial={fee.initial?.amountCents}/><DocumentField name={fee.id+'-evidence'} label={'Transfer fee '+(index+1)+' evidence'} initial={fee.initial?.evidence}/><button type="button" className="secondary" onClick={()=>setFees(current=>current.filter(item=>item.id!==fee.id))}>Remove fee {index+1}</button></fieldset>)}<button type="button" className="secondary" disabled={fees.length>=100} onClick={()=>setFees(current=>[...current,{id:crypto.randomUUID(),initial:undefined}])}>Add earlier transfer fee</button></>}
  <button type="submit">Keep balance item</button><button type="button" className="secondary" onClick={onCancel}>Cancel item changes</button>
 </fieldset></form>;
}
