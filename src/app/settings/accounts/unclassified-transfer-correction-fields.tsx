import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedTransferCorrectionFields({allocations}:{allocations:readonly Readonly<{id:string;cents:string}>[]}){return <div className={styles.wide}>
 <label htmlFor="transfer-correction-target">Recorded transfer identification</label><select id="transfer-correction-target" name="transfer-correction-target" required defaultValue=""><option value="" disabled>Choose a transfer identification</option>{allocations.map(row=><option key={row.id} value={row.id}>${dollars(row.cents)} still classified · {row.id}</option>)}</select>
 <small>Only principal still in transit can be corrected here. The original destination and fee expectation are retained. This does not record an arrival, return or second withdrawal.</small>
 </div>;}
