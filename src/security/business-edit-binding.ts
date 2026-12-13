import 'server-only';
import { createHash } from 'node:crypto';
// A form binding only. Never a credential or substitute for authorization.
export function businessEditBinding(businessId: string, sessionId: string) {
  return createHash('sha256')
    .update('crest.business.edit.v1\0')
    .update(businessId)
    .update('\0')
    .update(sessionId)
    .digest('base64url');
}
