import { reviseFunction } from './reviewed-function177.mjs';

// The database has always enforced both unique keys. Capture the independent
// lookup strategy in new reviews. Old commitments still replay the original
// complete, ordered identity list and its exact SHA-256.
const policy = 'unique_economic_key.v1';
const prior = ` -- Read the shared evidence table across every economic family, never only
 -- suspense items. Refuse overflow rather than return a partial duplicate list.
 IF (SELECT count(*) FROM(SELECT 1 FROM crest.external_money_evidence x WHERE x.business_id=business LIMIT 10001)bounded)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_MONEY_IDENTITY_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence x WHERE x.business_id=business;`;

export const identityReview178 =
  'crest_commands.unclassified_identity_available(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid,date,text,uuid,text,text)';

export function indexedEvidence() {
  const changed = reviseFunction(
    'crest_private.unclassified_money_source_context(uuid,uuid,uuid,text,uuid,date,text)',
    [
      [
        prior,
        " -- Revalidate the candidate envelope and economic identity through both unique indexes.\n identities:='[]'::jsonb;",
      ],
      ["'externalEvidence',identities", `'identityCheck','${policy}','externalEvidence',identities`],
    ],
  );
  const histories = ['inflow', 'outflow', 'outflow_history']
    .map((kind) =>
      reviseFunction('crest_private.verify_unclassified_' + kind + '(uuid,uuid)', [
        [
          'identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);',
          `identities:=CASE WHEN captured->>'identityCheck'='${policy}' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,g.commit_sequence) END;`,
        ],
        [
          "fresh:=(fresh-'sourceSha256')||jsonb_build_object('externalEvidence',identities",
          `fresh:=(fresh-'sourceSha256'-'identityCheck')
    ||CASE WHEN captured->>'identityCheck'='${policy}' THEN jsonb_build_object('identityCheck','${policy}') ELSE '{}'::jsonb END
    ||jsonb_build_object('externalEvidence',identities`,
        ],
      ]),
    )
    .join('\n');
  const returns = reviseFunction(
    'crest_private.unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date)',
    [
      [
        'SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id) INTO STRICT banking',
        `SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id)
     ||CASE WHEN r.review_context#>>'{banking,identityCheck}'='${policy}'
          THEN jsonb_build_object('identityCheck','${policy}') ELSE '{}'::jsonb END INTO STRICT banking`,
      ],
      [
        'crest_private.unclassified_prior_economic_identities(business,before_sequence)',
        `CASE WHEN banking->>'identityCheck'='${policy}' THEN '[]'::jsonb
    ELSE crest_private.unclassified_prior_economic_identities(business,before_sequence) END`,
      ],
    ],
  );
  return [
    changed,
    histories,
    returns,
    `RESET ROLE;
SET LOCAL search_path=pg_catalog;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.unclassified_identity_available(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,
 valid_until timestamptz,business uuid,epoch uuid,kind text,channel uuid,on_date date,
 fingerprint text,envelope uuid,identity_namespace text,external_reference text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $candidate$
DECLARE reviewed jsonb;
BEGIN
 reviewed:=crest_commands.read_fictional_unclassified_money_context($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF reviewed->>'identityCheck' IS DISTINCT FROM '${policy}' OR fingerprint IS NULL OR reviewed->>'sourceSha256' IS DISTINCT FROM fingerprint
   OR envelope IS NULL OR identity_namespace IS NULL OR identity_namespace!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
   OR external_reference IS NULL OR length(external_reference) NOT BETWEEN 1 AND 200
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_EVIDENCE_REVIEW_REQUIRED';END IF;
 RETURN NOT EXISTS(SELECT FROM crest.external_money_evidence x
          WHERE x.business_id=business AND x.id=envelope)
    AND NOT EXISTS(SELECT FROM crest.external_money_evidence x
          WHERE x.business_id=business AND x.provider_namespace=reviewed#>>'{channel,channel,providerNamespace}'
            AND x.external_account_id=(reviewed#>>'{channel,channel,accountId}')::uuid
            AND x.id_namespace=identity_namespace AND x.external_id=external_reference);
END $candidate$;
REVOKE ALL ON FUNCTION ${identityReview178} FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ${identityReview178} TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
`,
  ].join('\n');
}
