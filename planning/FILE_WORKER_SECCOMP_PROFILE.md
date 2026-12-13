# Pinned file-worker seccomp profile

2026-11-27. Security implementation decision; not deployment or real-data approval.

## Problem and evidence

The prior worker required Seccomp:2. On the local nested Docker host, that value is
also present when the requested worker filter is disabled. A bounded probe using
the cached154 image observed default2 filters, unconfined1 filter, and Seccomp:2 in
both. The standalone negative requirement therefore remained unresolved. The
dispatcher already refused unreviewed launch options; this did not prove the
worker's own admission check could distinguish the inherited filter.

## Decision

Use the vendored Apache-2.0 Moby profiles seccomp/v0.2.1 baseline at commit
5ad5f40ecde90d78e4a7c861c003fe92747d5518. It retains deny-by-default behavior and
every upstream rule except removal of getpriority from its allow rule. The derived
policy returns errno131 for that single syscall. No allow permission is added
relative to this pinned upstream policy. This is an explicit baseline; equivalence
to a locally generated Docker daemon default is not claimed.

The trusted operator writes the fixed compiled policy into its fresh private CLI
directory with exclusive creation and mode0600. The Docker client submits that
policy when creating the decoder. Before starting or sending input, the operator
requires no-new-privileges and compares the entire inspected policy with the pinned
one. Missing, unconfined, additional or changed policies refuse. A marker-only
allow-all substitute refuses even though it could reproduce the individual probe.
The profile file and owned decoder must be removed before releasing success.

Before reading input, each decoder calls Node's own-process priority query and
requires the observed syscall-specific errno131 verdict, in addition to every
previous Linux/nonroot/no-new-privileges/zero-capability/read-only/network/cgroup
bound. An inherited outer filter alone cannot satisfy this additional restriction
on the observed host. The bounded native probe confirms default and unconfined
queries succeed, while the pinned policy produces ERR_SYSTEM_ERROR with
info.errno=-131 and info.syscall=uv_os_getpriority. Its informational text is not
used because libuv exposes this uncommon errno as an unknown system error.

The marker proves the added restriction, not the contents of an arbitrary filter.
The separate full-policy inspection remains mandatory. The operator and Docker
daemon are trusted; this mechanism does not defend against a malicious host owner.
No policy path or policy bytes come from uploaded files or web requests.

## Reproducibility and release conditions

Upstream JSON bytes are pinned by SHA256
536529b665dd0972c37bfb569f5d4ac8a53592e7b00752bc39ff063ca9864c74.
Derived canonical JSON is
079053d9cbd2628f4cf00cbeafd66a7efa57a70906764aecf35091cac2b09091.
The source record, both JSON files and license live in release/third-party, already
covered by the existing build identity and Docker packaging. The reproducible
generator refuses another upstream hash or a missing/duplicate priority allow rule.
The compiled module independently checks the derived policy hash.

Existing Linux-host positive/negative tests remain required. Valid fixtures now
request the pinned profile. The unconfined negative keeps all other controls and
must fail, as must omission of the worker policy even when Docker supplies its
ordinary default. No original decoder-format, resource-limit, watchdog, cleanup,
source-identity or actual-image recovery requirement is waived. Current-image
native acceptance and deployment remain separate from this decision.

Primary references: [Docker seccomp profiles](https://docs.docker.com/engine/security/seccomp/),
[pinned Moby profile](https://github.com/moby/profiles/blob/5ad5f40ecde90d78e4a7c861c003fe92747d5518/seccomp/default.json),
[Node24 priority query](https://nodejs.org/docs/latest-v24.x/api/os.html#osgetprioritypid).
