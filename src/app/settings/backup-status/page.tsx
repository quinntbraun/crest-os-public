import { BackupStatus } from './backup-status';
import './backups.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default function BackupsPage() {
  return (
    <main className="backup-status">
      <a href="/settings">Business settings</a>
      <h1>Backup status</h1>
      <BackupStatus />
    </main>
  );
}
