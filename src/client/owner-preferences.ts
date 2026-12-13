import { ownerJson, type OwnerSession } from './owner-records';
import { ownerProfile } from '../operations/owner-preferences-contract';
export async function readPreferences(session: OwnerSession, revision: number | null = null) {
  return ownerProfile(
    await ownerJson(session, 'preferences', { revision }),
    session.scope.businessId,
    revision,
  );
}
