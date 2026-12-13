# Native sandbox test launch context

The exact public release45d0773b passed its24 prerequisite groups and Foundation checks through the production service and browser workflows. The portable container built and its nonroot/read-only server smoke check passed. The next image-sandbox command failed before any test because the shared worker-seccomp-profile helper imports the server-only module, whose Node export condition requires react-server.

All three existing image/PDF/HEIC sandbox commands use that helper. The specifically approved package.json correction adds --conditions=react-server to these commands. No dependency, lockfile, test assertion, worker resource limit, seccomp profile, access policy or application capability changes. The original command reproduces the same import failure in the isolated Linux harness.

Validation must retain the actual Linux/kernel requirement and exercise all three existing suites against the exact application image. Local operator harness dependencies come from that actual image; the existing pinned Linux fixture/tool harness supplies Docker and the synthetic encoder. This is not an emulated kernel or a replacement decoder. Preserve exact local and hosted source/image identities; a passing old-image command rehearsal does not establish acceptance of a newly packaged release. Fresh exact-source hosted acceptance remains mandatory.
