import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedDistributionCorrectionFields({allocations}:{allocations:readonly Readonly<{id:string;cents:string}>[]}){return <div className={styles.wide}>
 <label htmlFor="distribution-correction-target">Recorded owner distribution</label><select id="distribution-correction-target" name="distribution-correction-target" required defaultValue=""><option value="" disabled>Choose an owner distribution</option>{allocations.map(row=><option key={row.id} value={row.id}>${dollars(row.cents)} still classified · {row.id}</option>)}</select>
 <small>The original owner account and classification will be checked again. This corrects the explanation of the withdrawal; it does not claim that money came back.</small>
 </div>;}
