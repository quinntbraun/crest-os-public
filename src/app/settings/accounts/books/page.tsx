import { BooksWorkspace } from './workspace';
import s from './books.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function BooksPage() {
  return (
    <main className={s.page}>
      <BooksWorkspace />
    </main>
  );
}
