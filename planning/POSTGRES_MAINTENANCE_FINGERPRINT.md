# Stable migration protection comparisons

Public source 6324150ccdf869eb93fdccd8dc5e0f25aab675ad, tested merge f307d8a47dc4827fa170cdd770172e01fc243fb8, fails storage in run47336912151. All26 other prerequisite groups pass. Foundation correctly refuses to continue; build/artifact checks remain unrun.

The installed174 workflow compares the catalog twice without intervening DDL. The shared fingerprint included PostgreSQL physical maintenance statistics. A new actual PostgreSQL regression reproduces a changed fingerprint after VACUUM ANALYZE without DDL. The correction excludes only relpages, reltuples, relallvisible, relallfrozen, relfrozenxid and relminmxid from relation observations. All schema, constraint, owner, ACL, policy, function and row-security observations remain.

The regression passes after correction and independently detects added constraints, changed policies, broader grants and disabled row security. The exact storage command, with the regression appended, passes4/4 with zero skips in100910.3833ms. Existing installation, rollback, tampering and51-event accounting assertions remain unchanged. No application code, migration, registered version, business rule, database permission, timeout or production data changes.

This is local evidence for this correction. Its exact public source must pass hosted checks before release. V1 coding remains roughly75–80%, low confidence; actual Crest use NOT READY; real import0/160; spend$0. Repository and retained failure/reproduction evidence are sufficient to continue.
