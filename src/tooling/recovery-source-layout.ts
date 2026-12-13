import { isDeepStrictEqual } from 'node:util';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';

type Descriptor = Readonly<{ source: string; columns: readonly string[]; excluded?: readonly string[] }>;
function require(value: unknown): asserts value {
  if (!value) throw Error('RECOVERY_SOURCE_LAYOUT_REQUIRED');
}

// A business view intentionally selects a subset of physical columns. Full
// instance inventories additionally name every permitted exclusion.
export async function readRecoverySourceLayout(
  query: RecoveryBackupSnapshot['query'],
  inventory: readonly Descriptor[],
) {
  // Read physical types and key order for all tables in one catalog query.
  const descriptors = (
    await query(
      `SELECT source,
   (SELECT json_object_agg(a.attname,format_type(a.atttypid,a.atttypmod))
    FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid
      WHERE c.relkind='r' AND a.attrelid=source::regclass AND a.attnum>0 AND NOT a.attisdropped) AS types,
   ARRAY(SELECT a.attname::text FROM pg_catalog.pg_index i
    CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(num,pos)
    JOIN pg_catalog.pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.num
    WHERE i.indrelid=source::regclass AND i.indisprimary ORDER BY k.pos) AS keys
   FROM unnest($1::text[]) AS names(source)`,
      [inventory.map((item) => item.source)],
    )
  ).rows;
  const columns = new Map(descriptors.map((row) => [row.source, row]));
  const metadata = new Map<string, { types: Record<string, string>; primaryKey: string[] }>();
  require(columns.size === inventory.length);
  for (const descriptor of inventory) {
    const meta = columns.get(descriptor.source);
    require(meta && descriptor.columns.every((name) => typeof meta.types?.[name] === 'string'));
    if (descriptor.excluded) {
      const expected = [...descriptor.columns, ...descriptor.excluded].sort();
      require(isDeepStrictEqual(Object.keys(meta.types).sort(), expected));
    }
    const primaryKey = meta.keys as string[];
    require(
      Array.isArray(primaryKey) &&
        primaryKey.length > 0 &&
        primaryKey.every((key) => descriptor.columns.includes(key)),
    );
    metadata.set(descriptor.source, {
      types: Object.fromEntries(descriptor.columns.map((name) => [name, meta.types[name]])),
      primaryKey,
    });
  }

  return metadata;
}
