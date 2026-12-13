import {SaveReviewScreen} from './review';
import {FinancePendingNotice} from '../finance-pending-notice';
import {originalOperationKinds} from '../../security/original-operation-reference';
import type {OriginalOperationKind} from '../../security/original-operation-reference';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export default async function SaveReviewPage({searchParams}:{searchParams:Promise<{kind?:string|string[]}>}){
 const raw=(await searchParams).kind;
 const kind=typeof raw==='string'&&originalOperationKinds.includes(raw as OriginalOperationKind)?raw as OriginalOperationKind:'crm.customer.save';
 return <main className="customers save-review-page">
  <h1>Interrupted save review</h1>
  <FinancePendingNotice/>
  <SaveReviewScreen initialKind={kind}/>
 </main>;
}
