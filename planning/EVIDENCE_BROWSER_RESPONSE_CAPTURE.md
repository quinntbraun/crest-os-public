# Evidence browser response capture correction

2026-12-03. Test-observation correction; no application, database, financial-rule or permission change.

## Exact hosted failure

Public release source `d8292525c29328c215f34ec7e7876cdc60e52ab3`, tree `5cfca813b4284d230e790d41cb8186b8b4a0432b`: main run `47187453493`, Foundation job `144563602031` fails in **Production build and focused service workflow**. All 24 prerequisite jobs pass. The current172 upgrade/closing/export/restore group and the registered172 permissions/restricted-reader/atomic-install group pass before this failure.

`owner-external-evidence158-http-auth.test.mjs` fails when the evidence browser helper calls `response.json()` after awaiting the button click. Chromium reports `Network.getResponseBody: No data found for resource with given identifier` and explains that the response was navigated away from. The stack points to the helper's `click` function and its next evidence-directory load. Missing service screenshots are a secondary consequence: the step never reaches service-browser generation. Do not weaken that artifact requirement or label the production build passed; later commands in the failed step are unrun.

The retained failure excerpt is `.local/d829-foundation-failure.json`. The full original GitHub job log remains the authoritative hosted failure record.

## Small correction

The new `clickJsonResponse` helper registers the same response predicate before clicking and starts reading the original JSON body as soon as the response arrives. It awaits both the body and the original click. It performs no extra HTTP request, response substitution, retry or business action. Click failures and body-read failures remain failures. The evidence helper keeps its exact route/method predicate, status check, submitted reference/binding and all receipt, append-only history, original-save, phone/desktop and accessibility assertions.

This follows the installed Playwright 1.64.1 response API; [response JSON](https://playwright.dev/docs/api/class-response#response-json) reads the original body. The fix changes observation timing rather than introducing request routing or fabricated responses. The four focused regression cases are required in the existing CI step before its broader genuine browser scenarios.

## Executed local verification

- Four native regression cases pass. A deterministic navigation/auto-wait fixture reproduces the late-read discard; the new helper captures before discard and sends exactly one request. The other cases preserve body-read and click failures.
- Affected lint, workflow validation and whitespace checks pass.
- The existing registered158 complete evidence/export/default-recovery test passes: 1/1, 87,375.5058 ms.
- The first combined local attempt has 1/2 passing because the Windows host lacks the exact Chromium headless-shell revision required by the locked Playwright version. This is retained in `.local/evidence158-eager-body-native.log`; it is not an application failure or successful browser acceptance.
- After installing only the locked test browser into the workspace-local browser cache and verifying it launches, the affected genuine-MFA HTTPS browser scenario passes: 1/1, 100,325.4328 ms; total runner time 101,753.2613 ms. It includes actual React evidence saving, append-only revisions, original committed-save lookup after reload, phone/desktop overflow and WCAG checks, complete exports and the fixture's normal recovery assertions. Evidence: `.local/evidence158-eager-body-browser.log` and its printed synthetic result directory.

Full exact-source hosted acceptance for this correction is pending. Earlier passing prerequisites belong to their recorded source; no failed or unrun gate is waived. The separate intermittent synthetic owner-action HTTP400 investigation remains unresolved and is not repaired by this browser helper.

Production remains uninstalled and not ready for actual Crest use. Real customer import is 0/160 and new spend is $0. Full V1 scope, including held accounting construction, Calendar, complete independent recovery and owner/phone acceptance, remains on the release plan. Rough V1 coding completion remains about 75%, low confidence; this test correction and storage research do not represent new product workflows. Canonical source and fresh local/hosted evidence are sufficient to continue.
