# Original-document response observation correction

Public b038e7ce/main47772743755 failed opening-worksheet job146472750573 at opening-document-http-auth.test.mjs:37. Chromium reported that its response-body cache no longer contained the successful status reply. The existing early response observer was already active; starting response.json immediately did not prevent this observed eviction.

The caller now reuses clickBufferedJsonResponse, already used by owner evidence158. It buffers the one genuine server response outside Chromium's disposable cache, forwards the original reply and preserves method, headers, cookies and body. maxRetries and maxRedirects remain zero. No save is repeated, receipt fabricated, assertion removed or deadline raised. The product and document permissions are unchanged.

Executed in the delivery checkout:

- Existing seven-case real Chromium/WebKit helper suite passes7/7,7655.5825ms. It reproduces actual body eviction with the old observer and covers refusal, invalid JSON, disconnect, failed click, preserved headers/body/cookies and one server request.
- Genuine MFA original-document reservation/upload/verify/private-read/browser scenario passes1/1,99479.0298ms, preserving paused original lookup, no duplicate reservation, corrupted-object refusal, financial counts, actual bytes, phone/desktop layout and accessibility assertions.

Logs: .local/b038-opening-buffer-helper-20261207.log and .local/b038-opening-buffered-20261207-r1.log. Native tests use only disposable synthetic databases. The corrected source still needs its own complete hosted run. No production activation, customer import or spending occurred.
