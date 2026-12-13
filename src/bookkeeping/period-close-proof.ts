import 'server-only';
import { createHash } from 'node:crypto';
import { exactCustomerObject as exact } from '../customer/customer-contract.ts';

export const eventProofProfile = 'crest.period-close-posted-events.v1';
export const costProofProfile = 'crest.period-close-posted-costs.v1';
type Profile = typeof eventProofProfile | typeof costProofProfile;
type CloseProof = Readonly<{ profile: Profile; count: string; sha256: string }>;

export function validCloseProof(value: unknown, profile: Profile): value is CloseProof {
  return (
    exact(value, ['profile', 'count', 'sha256']) &&
    value.profile === profile &&
    typeof value.count === 'string' &&
    /^[1-9][0-9]{0,17}$/.test(value.count) &&
    typeof value.sha256 === 'string' &&
    /^[0-9a-f]{64}$/.test(value.sha256)
  );
}

// The SQL collector and the independent restore verifier use the same
// ordering and framing. At most one page is live, even for a full journal.
// Each input is an ordered, fixed-field fingerprint, never raw owner text.
export function closeProof(profile: Profile, fingerprints: Iterable<string>): CloseProof {
  const root = createHash('sha256');
  let count = 0;
  const page: string[] = [];
  function sealPage() {
    const next = createHash('sha256').update(page.join('\n'), 'utf8').digest('hex');
    if (count > page.length) root.update('\n');
    root.update(next);
    page.length = 0;
  }
  for (const item of fingerprints) {
    if (!item || /[\r\n]/.test(item)) throw Error('PERIOD_CLOSE_FINGERPRINT_REQUIRED');
    count++;
    page.push(item);
    if (page.length === 1024) sealPage();
  }
  if (page.length) sealPage();
  if (count === 0) throw Error('PERIOD_CLOSE_FINGERPRINT_REQUIRED');
  return Object.freeze({ profile, count: String(count), sha256: root.digest('hex') });
}
