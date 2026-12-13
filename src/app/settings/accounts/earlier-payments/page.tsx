import { EarlierPayments } from './workspace';
import s from '../books/books.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function EarlierPaymentsPage() {
  return (
    <main className={s.page}>
      <EarlierPayments />
    </main>
  );
}
