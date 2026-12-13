# Scheduling launch checkpoint — 2026-11-30

Status: not ready for real clients. Owner has signed in and explicitly selected the hosting workspace and database organization. The free cloud database project is provisioned and empty; no paid app service or live application is deployed. The owner approved a scheduling-first release; see `SCHEDULING_FIRST_RELEASE_DECISION.md`. Full Crest OS work continues, with unfinished accounting excluded from the first release.

## Owner account setup

1. Reuse the confirmed Render and Supabase accounts described in `CLOUD_HOSTING_SETUP.md`. Verify account multifactor authentication and configure the separate Crest application owner sign-in/MFA. Do not send passwords, recovery codes or API keys through chat.
2. Account creation does not select a paid service or authorize a purchase. Review actual configuration and total costs before provisioning. Retain the existing architecture/budget decision in `docs/ARCHITECTURE.md` section 9: target approximately $10/month, absolute $30/month recurring ceiling, no automatic paid upgrades. Supabase Pro is not an approved fallback.
3. Private-original storage, the independent backup vault, monitoring and any required document-worker host still need verified accounts/configuration. Do not assume two account signups complete hosting.

## Required delivery checks

- Complete release admission for one exact source, application image, schema and enabled scheduling capability set. `release/compatibility.json` remains blocked. The approved scope and tested server restrictions do not by themselves satisfy deployment or activation acceptance.
- Configure actual HTTPS, owner sign-in/MFA, database permissions and securely stored profiles. Verify provider access and trusted ingress rather than guessing proxy addresses. Use the existing local production-profile checker first, then the real deployment checks.
- Confirm current services/prices, booking hours, timezone, travel/buffer rules, allowed fulfillment modes and cancellation terms from owner-approved business settings. Historical examples are not current rules.
- Deploy only the capabilities and document workers accepted for the chosen release, with all declared dependencies. Keep financial records out of an unaccepted environment.
- Establish independent encrypted backups and separately held recovery keys. Restore off the application laptop and confirm data/attachments and access recovery.
- On desktop and a physical iPhone, sign in, create a test customer/vehicle and quote, book and reschedule a test job, verify conflict handling and persistence after reopening. Confirm enabled drop-off/pickup/photo paths separately. No real client booking until these checks pass.
- Add the HTTPS site to the iPhone Home Screen, verify the Crest icon and standalone opening, then repeat sign-in and scheduling. Desktop browser access remains supported.

## Home Screen implementation

`public/manifest.webmanifest` declares Crest OS, standalone presentation, root scope and `/schedule` launch. Root metadata provides the existing unmodified 1254-square Crest logo as browser/Apple icon and declares Apple web-app support; theme/background match the existing workspace. No offline booking, service worker, background synchronization or private-record cache is added. The manifest contains public brand/navigation metadata only. This enables an app-style web launch; it is not an App Store package or evidence of physical-device acceptance.

Current provider references: <https://render.com/pricing> and <https://supabase.com/pricing>. Supabase Free currently states 500 MB database, 5 GB egress and pausing after one week of inactivity; Pro starts at $25/month. Free-tier capacity, pausing detection and independent recovery remain launch gates, not assumed reliability.

## Local validation

Affected ESLint and optimized Next/server build (including TypeScript) pass. Source identity `2d9f918cf24d53ae9ff48303bf562768c9656eb59bf615008392e0a83d5be200` matches built server identity. Actual composite setup-shell server checks pass for manifest JSON, schedule HTTP response, generated manifest link, framework-generated `mobile-web-app-capable=yes`, Apple title/icon, theme color and actual PNG dimensions. Initial smoke expected the obsolete `apple-mobile-web-app-capable` name and failed that assertion; installed Next emits `mobile-web-app-capable`, and corrected inspection passes all eight checks. Both temporary server processes exited. These checks exercise generated public metadata, not production sign-in, accepted live booking, browser installation or a physical iPhone. Existing release/security/database policies are unchanged.
