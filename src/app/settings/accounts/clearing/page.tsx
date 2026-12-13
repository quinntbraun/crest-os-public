import {ClearingWorkspace} from './workspace';
import styles from './clearing.module.css';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export default function DepositsPage(){
  return <main className={styles.page}><ClearingWorkspace/></main>;
}
