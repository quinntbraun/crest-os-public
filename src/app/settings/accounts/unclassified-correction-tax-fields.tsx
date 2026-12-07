import styles from './unclassified-money.module.css';

export function UnclassifiedCorrectionTaxFields(){return <div className={styles.wide}>
 <label htmlFor="correction-purchase-tax">Purchase tax included in this correction ($)</label>
 <input id="correction-purchase-tax" name="correction-purchase-tax" inputMode="decimal" autoComplete="off" aria-describedby="correction-purchase-tax-help" required/>
 <small id="correction-purchase-tax-help">Enter the nonrecoverable purchase tax you reviewed within this correction, or 0.00 when none. No tax is prorated automatically. The original purchase stays in history. Combined corrections cannot exceed its tax or before-tax amounts.</small>
 </div>;}
