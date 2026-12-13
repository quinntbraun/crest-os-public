import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedPayableCorrectionFields({allocations}:{allocations:readonly Readonly<{id:string;cents:string}>[]}){return <div className={styles.wide}>
 <label htmlFor="payable-correction-target">Recorded vendor bill application</label><select id="payable-correction-target" name="payable-correction-target" required defaultValue=""><option value="" disabled>Choose a vendor bill application</option>{allocations.map(row=><option key={row.id} value={row.id}>${dollars(row.cents)} still applied · {row.id}</option>)}</select>
 <small>The original application and latest bill balance will be checked again. A correction reopens that part of the unpaid bill and returns its explanation to unclassified. It does not record a payment, expense or refund.</small>
 </div>;}
