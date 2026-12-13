import 'server-only';
import { sessionDatabase } from './session-database.ts';
import { sessionCredentialHash } from './session-credential.ts';
import { createSessionLifecycle } from './session-lifecycle.ts';
import type { SessionDatabaseConfiguration } from './session-database.ts';
import { parseRecoveryStatus } from '../operations/recovery-status-contract.ts';
import type { BackupScope } from '../operations/recovery-status-contract.ts';

export function recoveryStatusReader(
  config: SessionDatabaseConfiguration,
  provider: Parameters<typeof createSessionLifecycle>[1],
  tokens: Parameters<typeof createSessionLifecycle>[2],
) {
  const session = createSessionLifecycle(config, provider, tokens),
    database = sessionDatabase(config);
  return async (credential: string, businessId: string, scope: BackupScope, signal: AbortSignal) => {
    const hash = sessionCredentialHash(credential);
    try {
      const proof = await session.verify(credential, signal, 'background', false);
      const value = await database(
        `SELECT crest_commands.read_recovery_status(
        $1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::text) AS result`,
        [
          hash,
          proof.sessionId,
          proof.actorId,
          proof.provider.issuer,
          proof.provider.subject,
          proof.provider.sessionId,
          new Date(proof.provider.expiresAt),
          businessId,
          scope,
        ],
        signal,
      );
      signal.throwIfAborted();
      const result = parseRecoveryStatus(value, businessId);
      if (result.scope !== scope) throw Error('RECOVERY_SCOPE_REQUIRED');
      return result;
    } finally {
      hash.fill(0);
    }
  };
}
