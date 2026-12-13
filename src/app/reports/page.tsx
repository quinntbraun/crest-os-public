import {OwnerReports} from './owner-reports';
import styles from './reports.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function ReportsPage() {
  return <main className={styles.page}><OwnerReports/></main>;
}
