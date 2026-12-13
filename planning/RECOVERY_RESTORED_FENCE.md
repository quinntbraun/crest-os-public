# Local restored-database write fence

2026-11-26. Implements existing SECURITY7 and EXPORTS_AND_BACKUPS7 requirements,
without a schema change, new grant, production activation or new business rule.

The privileged offline recovery primitive `fenceRestoredDatabase` accepts an
opaque actual restored-data comparison and an opaque successful canonical finance
proof for that exact comparison. Copied/public summaries confer no authority.
The destination administrator connection must match the verified database/server
endpoint. Ordinary runtime credentials cannot be promoted by this helper.

Before changing anything, take the shared migration lock and exclusive restored
ordinary-table locks. An independent limited backup connection rechecks the exact
canonical schema/routines and every restored table fingerprint under those locks.
Any difference refuses before application triggers or the external intent hook.
No financial posting, replay, schema repair or trigger bypass is performed.

The caller must already have incident-specific owner/break-glass authorization
and an isolated destination. Its external journal port must retain the intent
outside the restored database before returning: point/incident/operation IDs,
destination fingerprint, previous/new business epochs and expected versions.
Only then revoke every live local session, rotate every owner security epoch,
rotate each business recovery epoch and disable every business's writes in one
transaction. Existing identity/session triggers retain history and erase revoked
provider-token ciphertext. Provider-managed authentication tables are not edited.
Historical updated_by attribution is retained; the actual privileged database
principal and incident operation are recorded by existing audit triggers. The
external incident record identifies the authorizing operator and owner evidence.

No success follows a failed or unacknowledged COMMIT. A failed post-commit journal
acknowledgment reports committed-journal review; do not retry with new identities.
Inspect the original operation's retained events and external intent. Existing
incident/operation use refuses. Cancellation closes the destination connection;
there is no automatic takeover, epoch substitution or uncertain retry.

This primitive cannot prove an external journal is durable/independently held,
that old source credentials/processes are fenced, or that provider sessions are
revoked. Its result explicitly preserves false provider-revocation, credential-
fencing, external-log-verification, app-started and reopening-authorization flags.
Production incident composition and actual app reopen remain unfinished. There
is no application route, automatic startup invocation or write-enabling method.

The integration uses only a disposable restored database and synthetic local
intent files. It verifies journal failure leaves sessions/authorities unchanged,
intent precedes revocation, every old session/epoch is invalidated, ciphertext is
cleared, writes stay disabled and existing identity/session events are retained.
This is not actual owner authorization, external custody or provider acceptance.

## Executed evidence

Native352895f01ec3035ee43424920f80229a0a23a634 passes23/23 in
`.local/restored146-local-fence-a/test.log`, with tracked source frozen, owned
cleanup awaited and runner reaped exit0. The fresh restored database exercises
both failed external intent and successful fencing. The parent explicitly checks
the returned local-session, write-disabled and rotated-epoch results and the
false provider-revocation/reopening flags. Existing recovery and financial fault
refusals remain passing. Four focused units, types and affected lint also pass.

This lane deliberately uses the synthetic application-image fixture. The local
runner inherited an overly broad actual-image scope sentence from the prior
runner; `scope-correction.json` explicitly corrects that label without changing
the original result or log. No actual-image or app-startup acceptance is claimed
on352895f. The separate129af5e actual-image combined recovery remains historical,
exact-source evidence in REGISTERED146_COORDINATED_RECOVERY.md.

Next connect incident authorization and independently durable external history,
provider revocation and old-runtime credential/connection exclusion, then actual
app reopening with recovered private configuration under the existing release
gates. No production authorization is inferred from this synthetic drill.
