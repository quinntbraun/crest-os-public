# Current accounting release checks

Reconciliation found two gaps between the delivery and accounting candidates. The accounting workflow did not require its six version172 native acceptance files, and its older diagnostic workflow omitted the delivery's archive-part regression and isolated push trigger. Two new regression tests fail against those original files and pass after the correction.

The normal workflow now runs the existing permissions, catalog, restoration, registered-source, managed-source and managed-install tests as one serial required step, before the release build, with a12-minute bound. The existing171 step, every historical database partition command and the120-minute Foundation deadline remain. The diagnostic workflow is copied byte-for-byte from the delivery checkout; its part-sizing tests, actual archive-planner check, source filters and isolated branch trigger are preserved. No test is removed, skipped or made optional.

Executed acceptance on the integrated candidate:

- All12 native cases pass, zero failed/cancelled/skipped,401,463.9452ms total. This is the exact new CI command, using disposable synthetic databases.
- All25 focused unit checks pass, including the two new workflow regressions, the subsequent recovery-tool server-condition regression, historical CI command preservation, archive part sizing and trace privacy. The initial style failure was corrected; affected lint passes afterward.
- The actual archive planner accepts the previously failing hosted image size in its retained native regression,1/1, without changing the128-part limit.
- Full types and actionlint pass for both workflows.
- All172 registered migration bytes verify. The first170 entries match the delivery registry exactly. Dependencies/runtime are unchanged; no tracked file is deleted. Proposed173 remains unregistered.
- Application content identity remains `955f49fd7809464071f6aafd539420e2dc5e360bf2833dfe9d1dd0ed694cc3be`, matching the separately verified172 app/worker recovery package.

CURRENT172_RELEASE_WORKFLOW.json binds the workflow/test/README sources, registry checks and complete native log. The README now distinguishes current172 development from the separate170 hosted delivery gate instead of leading with the historical164 package.

This corrects test wiring and source reconciliation. It does not establish complete hosted172 acceptance, normal production closing/browser acceptance, an explanation for the earlier intermittent recovery refusals, production activation or a real-customer import. The170 gate is now terminal failed at a separately reproduced recovery-tool launcher import; RECOVERY_TOOLS_SERVER_CONDITION.md records the correction and real2/2 local verification. Retain that exact terminal result before moving delivery once to a reviewed coherent172 source containing both corrections. Full approved V1, held accounting work, Calendar and remaining provider/owner/device requirements stay open. No paid service or real data changed.
