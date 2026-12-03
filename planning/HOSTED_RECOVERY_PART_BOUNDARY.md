# Hosted recovery archive part boundary

The focused diagnostic run47129960144/job144336641902 failed at recovery-release-files.ts:28, column177: the unchanged maximum of128 archive parts. The preceding backup-lease refusal was the fixture's deliberate same-business competing-lock check; that exclusion remains required. The terminal capture retained23 verified artifacts, zero uncertain artifacts and no unresolved publication. The observed RSS was714,285,056bytes with79,240,724,480bytes free disk; the evidence does not indicate disk exhaustion.

The downloaded synthetic artifact15735605588 ZIP matches SHA-256 cdb839a9286ec647ae72999d39da963b3b3b44585b8673f0604c4249d6fe0276. Its build manifest identifies PR merge5436e74f59ec081a0efef2fb01481f94040f67c7 for public head a6e9dc74452cfc3bf5a44ce795ad3dad3b038333. The actual image is1,078,736,384bytes and source archive76,134,400bytes. The fixture's fixed8MiB parts require129 image parts, exceeding128. Production's default256MiB and8GiB archive limit are unchanged and not the cause.

The actual-distribution test fixture now chooses the smallest8MiB multiple that fits every app/source/worker archive within128 parts. The hosted image selects16MiB; the8GiB maximum selects64MiB. Tiny synthetic fixtures retain8MiB. All actual archives, digests, identity checks, lease/role exclusions and recovery assertions remain. No application source, dependency, database permission or migration changed.

Executed checks:12 focused unit cases, full type checking and affected lint passed. A real1,078,736,384-byte synthetic file reproduces the old planner refusal and passes the unchanged production planner with65 contiguous, complete parts at the corrected size (1.338seconds locally). This is archive-boundary verification, not complete app/worker recovery acceptance. The full exact-source hosted recovery check remains required. The original failed diagnostic is retained; no unchanged rerun is used as a fix.

Full V1 remains open. Real use NOT READY; customer import0/160; new spend$0. Rough coding completion75%, low confidence. Repository and diagnostic evidence are sufficient to continue.
