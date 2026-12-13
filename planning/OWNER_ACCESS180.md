# Crest owner access and recovery

This is an operator guide for P01 and BR01. The commands below change access to one business. Do not run them against an owner account until the release, operator, target and incident or commissioning action are independently approved. The development drill uses isolated PostgreSQL, a disposable Auth instance, a local email template and a loopback inbox. It sends no real email.

## Keep this part in the offline owner kit

Keep proof of account ownership, provider and mailbox recovery methods, a protected second copy of the authenticator recovery material, the administrator contact, and the location of the encrypted recovery kit separate from this app and the primary phone. Check access to those materials during each recovery drill.

- **Lost phone, second factor available.** Sign in on a trusted device. Open Settings, then Signed-in devices. Verify which sign-in is missing and end it. If in doubt, use the option to sign out everywhere. Sign in again. Revoke the lost device with the mailbox and phone providers, replace a compromised authenticator through the incident procedure, and check that the old device cannot open a customer, photo, report or export.
- **Forgotten password, verified mailbox and authenticator available.** Contact the designated operator using the method in your offline kit. During the supervised reset, enter the email code, a new password and the authenticator code only on the verified private terminal. Sign in again after the operator confirms the hold is lifted.
- **Lost both devices.** Request suspension. Recover the mailbox independently first. Use the offline proof of ownership and the provider’s controlled account recovery process. The operator must verify the intended account and incident record before an administrative factor reset. Re-enroll on a clean device and rotate credentials before resuming.
- **Compromised mailbox.** Suspend access and block recovery mail until the mailbox is secured. Check forwarding rules, connected apps, active sessions, recovery methods and domain control. Review recent receipts, exports and authorization changes. Reset on a clean device and rotate any exposed keys.
- **Lost provider account.** Freeze web access, schedulers, calendar dispatch and writes. Use the verified offline recovery kit and provider support. Recover the existing project and identity or use a separately reviewed migration and restore. Preserve historical actor IDs and reconciliation evidence. Never create a replacement business to regain access.

A session already streaming a file cannot retract bytes already sent. The next request must fail. The owner must never send a password, recovery code, setup key or database credential in a message.

## Controlled commissioning

Read [the security contract](../docs/SECURITY.md) and [the installation controls](HOSTED_DATABASE_INSTALLER.md). Disable public signup, anonymous access and unused identity providers. Use a verified address and supervised account creation through the Auth provider. Pin the verified subject from administration. A matching email never creates a membership. Require asymmetric signing keys, password verification, TOTP, restricted redirect destinations and custom SMTP with verified DNS, SPF and DKIM. Keep single-session mode off. Use a recovery template with the inline `{{ .Token }}` code, no embedded sign-in links, third-party content or tracking. Confirm real delivery and safe failure in the approved environment before relying on it.

Use a clean private terminal with no recording, mirroring or shell tracing. Use the reviewed release and toolchain. Set the independently confirmed project ID in `CREST_OWNER_PROJECT`, the public publishable key in `CREST_OWNER_PUBLIC_KEY`, the lowercase provider subject in `CREST_OWNER_SUBJECT` and `CREST_ENV=production` only on the approved operator host. The command derives the issuer and direct US East 2 project target. If a session pooler is required, set `CREST_OWNER_DB_HOST` to the approved regional session hostname and use the independently verified trust chain. Connections require certificate and hostname checks. Never use transaction pooling. Do not copy this material into the web or worker environment.

Use a temporary authorized installation or incident administrator capable of setting the existing schema owner. Issue the time-limited database access separately and remove it immediately afterward. The software never grants itself membership. Enter passwords only at the hidden prompts. Calls require an interactive terminal and an explicit action and project check. Do not pass secrets in arguments. Save the non-secret subject, factor, actor, business and hold identifiers in the restricted operator record. Avoid public logs or screenshots.

1. Run `npm run owner:access -- inspect`. A new installation must be empty. Stop on a foreign, partial or unexpected identity. Verify the database migration receipt and target independently.
2. If no verified factor exists, use `npm run owner:access -- enroll`. Enter the owner password, add the displayed setup key in the authenticator and enter the current six digits. Store the separate emergency recovery material securely. A verified factor already present blocks fresh enrollment. If the command is interrupted, review the exact factor in the provider account before retrying.
3. Set `CREST_OWNER_FACTOR` to the independently checked verified TOTP factor ID, `CREST_OWNER_LABEL` to the owner's display name, `CREST_OWNER_LEGAL_NAME` to the confirmed legal name and `CREST_OWNER_TIMEZONE` to the approved IANA zone. Run `npm run owner:access -- link`. The command checks a fresh password, code, signed claims and live provider session before creating one owner, one business in setup, an active owner membership, a recovery authority and an empty finance control anchor in one transaction. It neither assigns balances nor authorizes financial posting.
4. Inspect again. Use exactly the same issuer, subject and verified factor in the protected application configuration. Verify sign-in, rejection of an unrelated identity, sign-out, two-device revocation and the recovery drill before real use. Finish the settings checklist. Record and remove temporary administrator access.

## Incident procedure

Verify the owner through independent channels. Record the reason, operator, project, stable actor and business, receipt and times outside the app. Stop affected workers and revoke any exposed external credentials. Run `inspect` after uncertain outcomes. Never retry a provider change or assume an interrupted transaction failed without reviewing its effects.

Set `CREST_OWNER_ACTOR` and `CREST_OWNER_BUSINESS` from trusted records. Use the commands below as arguments to `npm run owner:access --`.

| Action | Requirement and effect |
| --- | --- |
| `suspend` | After verification, suspend the one linked business, revoke all local sessions and rotate the actor epoch atomically. Save the returned reference as `CREST_OWNER_REFERENCE`. Confirm the hold with `inspect`. |
| `request` | Only for this hold. Submit the verified address after confirming mailbox security. The same reply is shown regardless of eligibility or delivery. |
| `reset` | Enter the new password twice, the emailed code and a current authenticator code for `CREST_OWNER_FACTOR`. A verified session for the configured subject, issuer and factor is required. The command requests global provider sign-out. The business remains suspended. |
| `enroll` | Only after the approved external factor reset and identity review, if needed. Keep the business, actor and hold reference set. Replace the pinned factor in both operator and application configuration. Check for unexpected factors and rotate the password. |
| `restore` | After resolving the incident, use a new password verification and current authenticator code. Wait for a fresh code if necessary. The proof must postdate the hold. The command requests global provider sign-out, rotates the local epoch again and restores only the evidenced previous setup or active status. A different hold, changed identity or prior receipt cannot release the business. |

Finally confirm the old cookie, password and codes fail, review security history, sign in again on verified devices, confirm normal foreground access and reconcile in-flight work. Review the owner’s authority and connected services before restarting dispatch. No recovery operation signs the owner into the browser automatically.

## Device cleanup

The signed-in owner can reduce one session or preview and revoke the entire current set. Recent verification is required. A changed set requires a new preview. Revocation clears local encrypted credentials inside the transaction. Run `npm run devices:reduce` on the dedicated maintenance host with the pinned issuer and actor in `CREST_DEVICE_ISSUER` and `CREST_DEVICE_ACTOR`. Give `CREST_DEVICE_INVENTORY_URL` and `CREST_DEVICE_EXECUTION_URL` separate restricted logins with exactly one settable role each, respectively `crest_inventory` and `crest_cleanup`. Keep them outside ordinary web and worker processes. Check the exit status and counts, review uncertain attempts and repeat until the eligible backlog is empty. Never delete provider rows manually. See [ADR36](../docs/ARCHITECTURE_DECISIONS.md).

## Verification and references

Run `npm run test:owner-access` only with the disposable migration sandbox and its pinned test Auth image. Test the owner devices fixture as well. The integration test enrolls TOTP, exercises the actual password and MFA exchange, rejects incorrect subjects, tests rollback and off-role denial, verifies suspension and ciphertext erasure, delivers and redeems a one-time recovery code using loopback SMTP, refuses replay and requires fresh sign-in. Hosted identity proof, SMTP delivery, recovery materials, lost-device testing and access removal remain operator evidence.

The Auth adapter follows the provider’s [password recovery flow](https://supabase.com/docs/guides/auth/passwords), [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [MFA verification](https://supabase.com/docs/guides/auth/auth-mfa) and [session model](https://supabase.com/docs/guides/auth/sessions). It grants no provider administration key to the web app. The browser continues to require separate password and TOTP evidence. An email recovery token cannot authorize workspace access.
