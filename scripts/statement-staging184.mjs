import { reviseFunction } from './reviewed-function177.mjs';

// Preserve legacy manual operation hashes. The preview and the file interpretation
// are part of the claim for a mapped input, including its nonposting exclusions.
export function statementStaging184() {
  const command =
    'crest_commands.stage_fictional_statement_import(' +
    'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,date,bigint,bigint,text,text,text,jsonb)';
  const lookup = reviseFunction(
    'crest_commands.lookup_fictional_statement_import(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
    [
      [
        "AND o.command_type='finance.statement.stage' AND o.state='committed';",
        "AND o.command_type IN ('finance.statement.stage','finance.statement.retire') AND o.state='committed';",
      ],
      [
        'IF saved.recovery_epoch<>original_epoch',
        `IF saved.command_type='finance.statement.retire' THEN
   IF (saved.result->>'originalEpoch',saved.result->>'statementId') IS DISTINCT FROM
    (original_epoch::text,original_statement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
   RETURN jsonb_build_object('state','retired');
 END IF;
 IF saved.recovery_epoch<>original_epoch`,
      ],
    ],
  );
  return (
    lookup +
    '\n' +
    reviseFunction(command, [
      ['DECLARE auth jsonb;', 'DECLARE csv jsonb; auth jsonb;'],
      [
        'IF requested_operation IS NULL OR requested_statement IS NULL',
        `IF jsonb_typeof(source_rows)='object' THEN
  csv:=source_rows;
  IF NOT csv ?& ARRAY['input','reviewSha256','links'] OR csv-ARRAY['input','reviewSha256','links']<>'{}'::jsonb
   OR jsonb_typeof(csv->'reviewSha256')<>'string' OR csv->>'reviewSha256' !~ '^[0-9a-f]{64}$'
   OR jsonb_typeof(csv->'links')<>'array' OR octet_length(csv::text)>139264 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_IMPORT_INPUT_REQUIRED'; END IF;
  source_rows:=crest_private.normalize_statement_csv184(csv->'input');
 END IF;
 IF requested_operation IS NULL OR requested_statement IS NULL`,
      ],
      [
        'INSERT INTO crest_private.operations(',
        `IF csv IS NOT NULL THEN
  payload_digest:=encode(sha256(convert_to(jsonb_build_array(payload_digest,csv)::text,'UTF8')),'hex');
 END IF;
 INSERT INTO crest_private.operations(`,
      ],
      [
        'INSERT INTO crest.statement_imports(',
        `IF csv IS NOT NULL THEN
  PERFORM crest_private.verify_statement_csv184(requested_business,channel.account_id,requested_channel,file_sha256,csv);
 END IF;
 INSERT INTO crest.statement_imports(`,
      ],
      [
        "receipt:=jsonb_build_object('schemaVersion',1",
        `IF csv IS NOT NULL THEN PERFORM crest_private.retain_statement_csv184(saved,csv); END IF;
 receipt:=jsonb_build_object('schemaVersion',1`,
      ],
    ])
  );
}
