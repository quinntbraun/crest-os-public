import {dollars} from './opening-worksheet-fields';
import styles from './unclassified-money.module.css';
type Allocation=Readonly<{id:string;cause:string;cents:string}>;
export function UnclassifiedCapitalCorrectionFields({allocations}:{allocations:readonly Allocation[]}){return <div className={styles.wide}>
 <label htmlFor="capital-correction-target">Recorded cost classification</label><select id="capital-correction-target" name="capital-correction-target" required defaultValue=""><option value="" disabled>Choose equipment or a prepaid cost</option>{allocations.filter(row=>row.cause==='fixed_asset'||row.cause==='prepaid').map(row=><option key={row.id} value={row.id}>{row.cause==='prepaid'?'Prepaid cost':'Equipment cost'} · ${dollars(row.cents)} still classified · {row.id}</option>)}</select>
 <small>The original cost, evidence and policy will be checked again before review. Recognized depreciation or prepaid expense must be corrected separately before reversing that part of the basis.</small>
 </div>;}
