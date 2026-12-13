import { RegisterWorkspace } from './workspace';
import s from '../books/books.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function PhysicalMoneyPage() {
  return (
    <main className={s.page}>
      <RegisterWorkspace />
    </main>
  );
}
