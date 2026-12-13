# Preserve the original evidence-save response

The exact public source d2548ee4f39f4c4f74b99c414daa50801a14ad9d passed all 26 prerequisite jobs in run 47267237505. Foundation job 144835963063 then failed in the genuine-MFA registered158 evidence journey: Chromium could not retrieve the second save's response body from its network cache. The production build and later service journey were not reached. The missing service screenshots are a consequence of that earlier failure.

The previous reader already started reading on the response event. That scheduling improvement did not eliminate this hosted failure. A real Chromium regression now reproduces the unavailable-body error by delaying observation across navigation. This demonstrates the failure mechanism; it does not establish what caused the hosted resource to disappear. A separate attempted reproduction using a second inspector session's small buffer did not reproduce it and was discarded.

The test-only replacement intercepts only the specified same-origin POST, performs that original request once with retries and redirect following disabled, and reads its actual server reply before fulfilling the browser request unchanged. The caller still checks the real browser response status, request payload and edit-binding header. No response is fabricated and no financial save is repeated. Other endpoints and methods retain their ordinary path; the handler is removed afterward.

Executed local acceptance:

- Eleven focused cases pass, zero skipped: real Chromium failure reproduction, Chromium/WebKit preservation across navigation, unchanged cookies/binding/payload, exactly one server POST, server refusal, malformed JSON, lost acknowledgement, click failure, handler cleanup and the four existing observer cases.
- The unchanged full registered158 MFA/HTTPS workflow passes 1/1, zero skipped, 103383.6951 ms. It retains both append-only evidence saves, the original receipt's recovery after reload, complete financial exports, phone/desktop layout and accessibility assertions.
- Affected helper/regression lint passes. Application source, migrations, permissions, financial rules and dependency versions are unchanged by this delivery correction.

Focused reproduction command (both installed Playwright engines required):

    node --test tests/integration/click-buffered-json-response.test.mjs tests/integration/click-json-response.test.mjs

Full workflow command (isolated test database/Docker and test tooling required):

    node --conditions=react-server --test tests/integration/owner-external-evidence158-http-auth.test.mjs

The existing required hosted owner-evidence command exercises the corrected caller. A fresh complete exact-source hosted gate is still required. This correction provides no production activation, real customer import, accounting activation or paid-service authorization.
