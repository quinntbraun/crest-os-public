import {OwnerReview} from './owner-review';
import styles from './review.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function ReviewPage() {
  return <main className={styles.page}><OwnerReview/></main>;
}
