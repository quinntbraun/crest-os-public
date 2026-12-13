'use client';
import {sealSingleEmbeddedFeeIdentity} from '../../../bookkeeping/embedded-fee-contract';
import type {parseTransferFeeOptions} from '../../../bookkeeping/transfer-fee-contract';
import {value} from './opening-worksheet-fields';
import styles from './business-transfers.module.css';
type Accounts=ReturnType<typeof parseTransferFeeOptions>['feeAccounts'];
const key=(a:Accounts[number])=>a.accountId+':'+a.providerNamespace;
export function prepareTransferFeeIdentity(form:FormData,accounts:Accounts,businessId:string,operationId:string,cents:string|null,proof:{reference:string;sha256:string},allowedAccounts:readonly (string|undefined)[]){
 if(cents===null||cents==='0')return null;
 const account=accounts.find(a=>key(a)===value(form,'fee-account'));if(!account||!allowedAccounts.includes(account.accountId)||form.get('fee-id-confirmed')!=='on')throw Error('TRANSFER_FEE_REFERENCE_REQUIRED');
 return sealSingleEmbeddedFeeIdentity({operationId:crypto.randomUUID(),componentId:crypto.randomUUID(),economicFee:{businessId,providerNamespace:account.providerNamespace,externalAccountId:account.accountId,namespace:value(form,'fee-namespace'),id:value(form,'fee-id'),normalizationRule:'exact_case_v1'},feeEvidence:proof,reason:value(form,'reason')},businessId,operationId,cents);
}
export function TransferFeeFields({accounts,idPrefix}:{accounts:Accounts;idPrefix:string}){return <div className={styles.evidence}>
 <p className={styles.hint} id={idPrefix+'-help'}>For a fee above $0, identify the specific fee in the provider’s records. Keep its reference type, spelling and case. Leave these details blank for a $0 fee.</p>
 <label>Provider charging the fee<select name="fee-account" aria-label="Provider charging the fee" aria-describedby={idPrefix+'-help'} defaultValue=""><option value="">Choose the provider’s account</option>{accounts.map(a=><option key={key(a)} value={key(a)}>{a.label} · {a.accountCode}</option>)}</select></label>
 <div className={styles.pair}><label>Fee reference<input name="fee-id" maxLength={200} autoCapitalize="none" spellCheck={false}/></label><label>Fee reference type<input name="fee-namespace" maxLength={80} pattern="[A-Za-z0-9][A-Za-z0-9_.-]*" autoCapitalize="none" spellCheck={false}/></label></div>
 <label className={styles.check}><input name="fee-id-confirmed" type="checkbox"/>I checked these fee references against the settlement document.</label>
 </div>;}
