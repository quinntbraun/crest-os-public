'use client';
import {useState} from 'react';
import type {UnclassifiedCapitalRequest} from '../../../bookkeeping/unclassified-capital-contract';
import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedCapitalFields({kind}:{kind:'fixed_asset'|'prepaid'}){
 const [sharedEvidence,setSharedEvidence]=useState(false);
 return <>
  <div className={styles.wide}><label htmlFor="capital-label">{kind==='fixed_asset'?'Equipment name':'Prepaid cost name'}</label><input id="capital-label" name="capital-label" required maxLength={200}/></div>
  <div><label htmlFor="capital-category">{kind==='fixed_asset'?'Equipment category':'Benefit category'}</label><input id="capital-category" name="capital-category" required maxLength={200}/></div>
  <div><label htmlFor="capital-policy">Approved book policy or adviser reference</label><input id="capital-policy" name="capital-policy" required maxLength={200}/></div>
  {kind==='fixed_asset'?<>
   <div><label htmlFor="capital-in-service">Placed in service</label><input id="capital-in-service" name="capital-in-service" type="date"/><small>Leave blank if this has not been established.</small></div>
   <div><label htmlFor="capital-residual">Reviewed residual value ($)</label><input id="capital-residual" name="capital-residual" inputMode="decimal" autoComplete="off"/><small>Optional. Leave blank when unresolved.</small></div>
   <div><label htmlFor="capital-life">Reviewed useful life (months)</label><input id="capital-life" name="capital-life" inputMode="numeric" autoComplete="off"/><small>Optional whole months; no life is assumed.</small></div>
   <div><label htmlFor="capital-method">Reviewed book depreciation method</label><input id="capital-method" name="capital-method" maxLength={200}/><small>Optional. No depreciation is calculated or posted here.</small></div>
  </>:<>
   <div><label htmlFor="capital-benefit-start">Benefit starts on</label><input id="capital-benefit-start" name="capital-benefit-start" type="date" required/></div>
   <div><label htmlFor="capital-benefit-through">Benefit ends on</label><input id="capital-benefit-through" name="capital-benefit-through" type="date" required/></div>
  </>}
  <div className={styles.wide}><label className={styles.confirmation}><input name="capital-shared-evidence" type="checkbox" checked={sharedEvidence} onChange={event=>setSharedEvidence(event.target.checked)}/>The supporting file documents ownership, business use, and the approved book basis and policy.</label><small>Otherwise, identify each supporting file below. Files stay on your device; this records their names and fingerprints.</small></div>
  {!sharedEvidence&&<>
   <div className={styles.wide}><label htmlFor="capital-ownership-file">Ownership evidence</label><input id="capital-ownership-file" name="capital-ownership-file" type="file" required/></div>
   <div className={styles.wide}><label htmlFor="capital-business-file">Business-use evidence</label><input id="capital-business-file" name="capital-business-file" type="file" required/></div>
   <div className={styles.wide}><label htmlFor="capital-approval-file">Approved basis and policy evidence</label><input id="capital-approval-file" name="capital-approval-file" type="file" required/></div>
  </>}
 </>;
}

export function UnclassifiedCapitalReview({schedule}:{schedule:UnclassifiedCapitalRequest['schedule']}){
 return <>
  <div><dt>{schedule.kind==='fixed_asset'?'Equipment':'Prepaid cost'}</dt><dd>{schedule.label} · {schedule.category}</dd></div>
  <div><dt>Approved book basis</dt><dd>${dollars(schedule.approvedBasisCents)}</dd></div>
  <div><dt>Approved policy</dt><dd>{schedule.policyVersion}</dd></div>
  {schedule.kind==='fixed_asset'?<>
   <div><dt>In service</dt><dd>{schedule.placedInServiceOn??'Not established'}</dd></div>
   <div><dt>Residual value</dt><dd>{schedule.residualCents===null?'Unresolved':'$'+dollars(schedule.residualCents)}</dd></div>
   <div><dt>Useful life</dt><dd>{schedule.usefulLifeMonths===null?'Unresolved':schedule.usefulLifeMonths+' months'}</dd></div>
   <div><dt>Book method</dt><dd>{schedule.method??'Unresolved'}</dd></div>
   <div><dt>Valuation</dt><dd>Depreciation not assessed/recorded. Book cost is not a verified carrying value.</dd></div>
  </>:<div><dt>Benefit interval</dt><dd>{schedule.benefitStartsOn} through {schedule.benefitThroughOn}. Expense releases require a separate review.</dd></div>}
  <div><dt>Ownership evidence</dt><dd>{schedule.ownershipEvidence.reference}</dd></div>
  <div><dt>Business-use evidence</dt><dd>{schedule.businessUseEvidence.reference}</dd></div>
  <div><dt>Basis/policy evidence</dt><dd>{schedule.approvalEvidence.reference}</dd></div>
 </>;
}
