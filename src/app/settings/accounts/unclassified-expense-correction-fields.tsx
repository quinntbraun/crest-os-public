import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedExpenseCorrectionFields({allocations}:{allocations:readonly Readonly<{id:string;cents:string}>[]}){return <div className={styles.wide}>
 <label htmlFor="expense-correction-target">Recorded business expense</label><select id="expense-correction-target" name="expense-correction-target" required defaultValue=""><option value="" disabled>Choose a business expense</option>{allocations.map(row=><option key={row.id} value={row.id}>${dollars(row.cents)} still classified · {row.id}</option>)}</select>
 <small>The original category, purchase date, vendor and purchase-tax facts will be checked again and retained. This corrects the accounting classification; it does not record a supplier refund.</small>
 </div>;}
