# Hosted PostgreSQL minor-version compatibility

Fresh read-only provider inspection reports PostgreSQL 17.12 / Supabase image
17.12.0.002. The canonical test toolchain remains pinned to 17.11.0.006. No live
database, production role, migration register or original toolchain was changed.

A private, owned archive of canonical source `2fef3a37` (tree
`573b298df84683071dc97a5a0a595d80672e1a0f`) was rehearsed against
`supabase/postgres:17.12.0.002@sha256:0b64586fb84124b9070525a6528616594a1aa84a75d84cd4c3d43acc8de3ba92`.
An archive-by-archive comparison verifies that the only changed copied file is
`release/toolchain.json`. The canonical toolchain SHA-256 remains
`6cc61fdba6928f3473072563c7688cc67d42eeea132553aa451d1b999652575b`.
The local preparation and qualification records retain the exact image and logs.

Executed unchanged native checks:

| Workflow | Result | Duration |
| --- | --- | --- |
| Registered 173 atomic installation and late rollback | 1/1 pass | 106.60 s |
| Held 176 complete source capture and actual restoration | 1/1 pass | 128.44 s |
| Held 176 desktop/phone expense, interrupted-save and reload | 1/1 pass | 192.63 s |

Installation retains owner/MFA, provider-capacity, role, namespace, default ACL,
restricted-reader and atomic rollback assertions. Restoration checks all 252
sources, 1,085 relationships, 51 financial events and six original-reference
retirements. Browser acceptance retains genuine MFA/HTTPS, four deliberately
lost committed classification replies, no duplicate movement, inside-gross tax,
opaque-only pending storage, both engines, zero accessibility violations and
zero horizontal overflow.

Primary version sources: [Supabase image](https://hub.docker.com/layers/supabase/postgres/17.12.0.002/images/sha256-3049c3a081fcc259894ee962edbe2331901fbf7eb0e46c2930c61649a5a7b64a?tab=layers),
[Supabase release](https://github.com/supabase/postgres/releases/tag/17.12.0.002),
[PostgreSQL 17.12 release notes](https://www.postgresql.org/docs/release/17.12/).

This qualifies compatibility of these synthetic workflows. It does not adopt a
new production image, replace dependency/security review, register held 176,
certify the complete V1, install production, or import customers.
