# Dependency security correction — 2026-12-01

Published source46d5dc8d (localfe400d01) passed all21 prerequisite jobs in main run46747446706, including Database foundation, genuine authentication and every browser group. The separate expense and commercial workflows46747446676/46747446659 passed. Final Foundation checks job143024788773 failed its unchanged `npm audit --audit-level=low` gate: one critical and nine high dependency findings. Later screenshot preservation also failed because the early stop prevented screenshots from being generated. This source is not accepted for installation or production use.

The correction pins cross-spawn7.1.0 and updates the existing minimatch override11.0.1→11.0.8. The lockfile changes only those packages and minimatch's required @isaacs/nonrecursive-glob-match1.0.3→1.1.0. All are development dependencies. Direct dependencies, application code, migrations, workflow commands and security policy remain unchanged. The existing matcher regression updates its reviewed version to11.0.8 while retaining TypeScript, dotfile, ignore and bounded-amplification assertions.

Primary advisories checked2026-12-01:

- https://github.com/advisories/GHSA-ghv9-86vm-4v8m — cross-spawn Windows batch-command injection; fixed7.1.0.
- https://github.com/advisories/GHSA-cf2h-pxjq-68xw — minimatch wildcard compilation amplification; fixed11.0.7, included in11.0.8.
- https://github.com/advisories/GHSA-c859-jr93-m5j4 — minimatch literal-escape mismatch; fixed11.0.8.

Official npm metadata confirms the selected versions and their SHA-512 artifact checksums. The exact lockfile is installed with package scripts disabled. Local validation passes: zero npm-audit findings, all298 locked package licenses/integrities and exact pins, full ESLint, full TypeScript, all11,748 units/760 files and optimized Next/custom-server build. The first combined build/test run exposed the stale matcher-version expectation and one five-second offline subprocess timeout under concurrent build load. After updating only the reviewed matcher version, the complete suite passes with the build finished; its timeout and security assertions remain unchanged.

New exact public-source review and complete hosted acceptance remain required. Previous passing jobs do not certify this new lockfile. Artifact uploads stay deferred until the corrected exact source passes. Independently retained encrypted source, application/history/image custody, the selected-project installer, runtime/backup integration, genuine production import and physical-phone acceptance remain pending. Real customers imported:0. No paid service or spending-cap change is authorized by this correction.
