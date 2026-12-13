import type { RecoveryStatus } from '../operations/recovery-status-contract';
import { recoveryProtectionStatus } from '../tooling/recovery-protection-policy';

const headings = {
  current: 'Backup is current',
  warning: 'Backup is overdue',
  critical: 'Backup needs urgent attention',
  breach: 'The 24-hour recovery limit has been reached',
  unprotected: 'No complete backup on record',
};
export function protectionSummary(status: RecoveryStatus) {
  const { level, ageMilliseconds, attentionRequired } = recoveryProtectionStatus(
    status.checkedAt,
    status.lastComplete?.snapshotAt ?? null,
  );
  const minutes = ageMilliseconds === null ? null : Math.floor(Number(ageMilliseconds) / 60000);
  const age =
    minutes === null
      ? null
      : minutes < 1
        ? 'less than a minute'
        : minutes < 60
          ? minutes + ' min'
          : minutes < 1440
            ? Math.floor(minutes / 60) + ' hr' + (minutes%60?' ' + (minutes % 60) + ' min':'')
            : Math.floor(minutes / 1440) + ' d ' + Math.floor((minutes % 1440) / 60) + ' hr';
  const interrupted = status.unresolved > 0 || status.lastAttempt?.state === 'failed';
  const issue =
    status.unresolved > 0
      ? 'A backup still needs verification.'
      : status.lastAttempt?.state === 'failed'
        ? 'The latest backup failed.'
        : '';
  return {
    level,
    age,
    title: level === 'current' && interrupted ? 'Check the backup history' : headings[level],
    issue,
    needsReview: attentionRequired || interrupted,
  };
}
