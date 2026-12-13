import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { reviseFunction } from './reviewed-function177.mjs';
import { applyPreferences180 } from './apply-preferences180.mjs';
import { fieldSources } from '../src/bookkeeping/field-source-columns.ts';

const proposal = (name) =>
  readFile(new URL('../planning/proposals/' + name + '180.sql', import.meta.url), 'utf8');
const tenant = "nullif(current_setting('crest.business_id',true),'')::uuid";
const actor = "nullif(current_setting('crest.actor_id',true),'')::uuid";
const operation = "nullif(current_setting('crest.operation_id',true),'')::uuid";
function protect({ source, columns }) {
  assert(/^crest\.[a-z_]+$/.test(source) && columns.every((column) => /^[a-z0-9_]+$/.test(column)));
  assert(
    columns.includes('business_id') && columns.includes('operation_id') && columns.includes('created_by'),
  );
  return `
ALTER TABLE ${source} ENABLE ROW LEVEL SECURITY;
ALTER TABLE ${source} FORCE ROW LEVEL SECURITY;
REVOKE ALL ON ${source} FROM PUBLIC;
CREATE TRIGGER retain_source BEFORE UPDATE OR DELETE OR TRUNCATE ON ${source}
  FOR EACH STATEMENT EXECUTE FUNCTION crest_private.field_retain_source();
GRANT SELECT,INSERT ON ${source} TO crest_booking_owner;
CREATE POLICY owner_record_read ON ${source} FOR SELECT TO crest_booking_owner USING (business_id=${tenant});
CREATE POLICY owner_record_append ON ${source} FOR INSERT TO crest_booking_owner
  WITH CHECK (business_id=${tenant} AND created_by=${actor} AND operation_id=${operation});
GRANT SELECT ON ${source} TO crest_backup_reader;
CREATE POLICY owner_record_backup ON ${source} FOR SELECT TO crest_backup_reader USING (true);
GRANT SELECT (${columns.join(',')}) ON ${source} TO crest_business_source_owner;
CREATE POLICY owner_record_export ON ${source} FOR SELECT TO crest_business_source_owner
  USING (business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
`;
}

export async function ownerField180() {
  return [
    'RESET ROLE; SET LOCAL ROLE crest_schema_owner;',
    await proposal('service_photo_tables'),
    await proposal('preferences_table'),
    await proposal('outreach_tables'),
    await proposal('quote_travel_table'),
    ...fieldSources.map(protect),
    await proposal('owner_records'),
    await proposal('owner_preferences'),
    await proposal('quote_travel'),
    await proposal('outreach_drafts'),
    await proposal('outreach_commands'),
    await proposal('outreach_reads'),
    await proposal('service_photos'),
    await proposal('service_photo_reads'),
    await proposal('relationships'),
    await proposal('owner_statement'),
    await proposal('live_field'),
    await proposal('owner_attention'),
    reviseFunction('crest_private.owner_attention177(uuid,text)', [
      [
        `  SELECT 'custody',c.id,NULL::date,replace(c.mode,'_',' '),jsonb_build_object('job',c.job_id),jsonb_build_object('inCustody',1)
  FROM crest.custody_cases c WHERE c.business_id=tenant AND c.state='held'`,
        '  SELECT * FROM crest_private.owner_priorities180(tenant,zone)',
      ],
    ]),
    await proposal('lead_history'),
    await proposal('owner_devices'),
    await proposal('owner_access'),
    applyPreferences180(),
    'RESET ROLE; SET LOCAL ROLE crest_schema_owner;',
    'REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_booking_owner;',
    'RESET ROLE;',
  ].join('\n');
}
