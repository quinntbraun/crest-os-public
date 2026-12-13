# Isolated export evidence collection

Exact public source 8f7011dd17d6d2a469ca5ce05f803a70f254e382 completed both database partitions and 19 of 20 browser groups successfully. The isolated workspace-exports job completed all 38 tests with zero failures, cancellations or skips in 997,955.870698 milliseconds, then failed the runner's nonempty screenshot inventory check. Foundation correctly refused to proceed after that prerequisite failed. Both ancillary workflows passed.

The export writers produce export-files, export-center and current-original-zip PNG names. The runner's existing filename allowlist omitted all three families. Previously the shared workspace group supplied other screenshots, masking the omission. The isolated job exposed the evidence-collection defect.

The correction admits those three exact PNG families alongside existing families. The nonempty requirement, all required views, both engines, all cases, deadlines and downstream prerequisites remain unchanged. No application behavior, schema, migration, access policy or financial rule changes.

A regression test runs the actual collector expression against both engines' export filenames and refuses unrelated files and private browser artifacts. Before the correction, it reproduced the empty inventory; after the correction both cases pass. The full hosted release must still rerun against this new exact source. Earlier image recovery evidence remains bound to its original source and does not establish recovery of the new artifact.
