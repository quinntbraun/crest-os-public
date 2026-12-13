import assert from 'node:assert/strict';
import { ownerSourceAdditions, ownerSourceExtensions } from '../src/bookkeeping/owner-source-fields.ts';
import { reviseFunction } from './reviewed-function177.mjs';

function literals(values) {
  assert(values.length > 0 && values.every((v) => /^(crest\.)?[a-z_][a-z_0-9]*$/.test(v)));
  return values.map((v) => "'" + v + "'").join(',');
}

// Authorize only explicitly named columns. Enforce physical order, ownership
// and forced RLS during installation and on every page read. Each new relation
// receives the same business fence as its predecessors.
export function ownerSource177() {
  const added = literals(ownerSourceAdditions.map((d) => d.source));
  const changed = literals(Object.keys(ownerSourceExtensions));
  const dictionary = ownerSourceAdditions
    .map((d) => " ('" + d.source + "',ARRAY[" + literals(d.columns) + "],'business_id'),")
    .join('\n');
  return [
    reviseFunction('crest_private.business_source_dictionary_unclassified()', [
      [
        "WHEN 'crest.journal_lines' THEN fields||ARRAY['unclassified_money_item_id']",
        Object.entries(ownerSourceExtensions)
          .map(([name, column]) => {
            const fields = name === 'crest.journal_lines' ? ['unclassified_money_item_id', column] : [column];
            return "WHEN '" + name + "' THEN fields||ARRAY[" + literals(fields) + ']';
          })
          .join('\n '),
      ],
      ['UNION ALL SELECT * FROM(VALUES', 'UNION ALL SELECT * FROM(VALUES\n' + dictionary],
    ]),
    reviseFunction(
      'crest_commands.business_source_page_unclassified(uuid,text,text,pg_catalog._text,integer)',
      [
        ["'crest.business.rows/unclassified-v1'", "'crest.business.rows/owner-v28'"],
        ['d.source_name=ANY(ARRAY[', `d.source_name=ANY(ARRAY[${changed},${added},`],
        [
          "CASE WHEN requested_source='crest.accounting_period_closes' THEN 33554432",
          `CASE WHEN requested_source IN ('crest.accounting_period_closes',${added}) THEN 33554432`,
        ],
      ],
    ),
    `RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $export177$
DECLARE d record; relation regclass; fields_sql text;
BEGIN
  IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>232
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_SOURCE_SCHEMA_REQUIRED'; END IF;
  FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified()
    WHERE source_name IN (${changed},${added})
  LOOP
    relation:=to_regclass(d.source_name);
    IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r'
       AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
      OR d.fields IS DISTINCT FROM (SELECT array_agg(a.attname::text ORDER BY a.attnum)
          FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_SOURCE_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
    SELECT string_agg(format('%I',field),',') INTO fields_sql FROM unnest(d.fields) field;
    EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',fields_sql,relation);
    IF d.source_name IN (${added}) THEN
      EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation);
      EXECUTE format($policy$CREATE POLICY owner_export_scope ON %s FOR SELECT TO crest_business_source_owner
        USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid)$policy$,relation);
    END IF;
  END LOOP;
END $export177$;
RESET ROLE;`,
  ].join('\n');
}
