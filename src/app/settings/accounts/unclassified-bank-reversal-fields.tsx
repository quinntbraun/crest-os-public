import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';

export function UnclassifiedBankReversalFields({allocations}:{allocations:readonly Readonly<{id:string;cents:string}>[]}){return <div className={styles.wide}>
 <label htmlFor="bank-reversal-target">Recorded bank return</label><select id="bank-reversal-target" name="bank-reversal-target" required defaultValue=""><option value="" disabled>Choose the return reversed by the bank</option>{allocations.map(row=><option key={row.id} value={row.id}>${dollars(row.cents)} still recorded as returned · {row.id}</option>)}</select>
 <small>Use for a confirmed bank debit reversing this return. Keep both bank transaction references. The original return remains in history.</small>
 </div>;}
