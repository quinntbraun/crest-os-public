import { reviseFunction } from './reviewed-function177.mjs';

const auth = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const args = '($1,$2,$3,$4,$5,$6,$7,$8)';
const authorize = 'crest_commands.read_authorized_business_context' + args;
const verifyBulk = 'crest_commands.authorize_source_export_read' + args;
function scope(bulk, handoff) {
  return 'crest_private.analytical_scope179($1,$2,$3,$4,$5,$6,$7,$8,' + bulk + ',' + handoff + ')';
}
function check(variable, bulk) {
  return `IF ${variable} IS DISTINCT FROM ${scope(bulk, true)} THEN
    RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='CREST_TENANT_READ_DENIED';
  END IF;`;
}

function releasedReports() {
  const procedures = [
    ['read_fictional_trial_balance_v16', 'date'],
    ['read_fictional_journal_v21', 'date,uuid,uuid,integer,text'],
    ['read_fictional_recorded_income_statement_v7', 'date,date', 'authority'],
    ['read_fictional_receivable_aging_v157', 'date', 'auth', true],
    ['read_fictional_customer_funds_v157', 'date', 'auth', true],
  ];
  return (
    procedures
      .map(([name, suffix, variable = 'auth', addHandoff]) =>
        reviseFunction('crest_commands.' + name + '(' + auth + ',' + suffix + ')', [
          [variable + ':=' + authorize, variable + ':=' + scope(false, false)],
          addHandoff
            ? [' RETURN result;', ' ' + check(variable, false) + '\n RETURN result;']
            : ['PERFORM ' + authorize + ';', check(variable, false)],
        ]),
      )
      .join('\n') +
    reviseFunction(
      'crest_commands.read_owner_activity177(' + auth + ',date,date,text,text,text,integer,text,boolean)',
      [
        [
          `IF bulk THEN
    authority := ${verifyBulk};
  ELSE
    authority := ${authorize};
  END IF;`,
          'authority := ' + scope('bulk', false) + ';',
        ],
        [
          `IF bulk THEN
    PERFORM ${verifyBulk};
  ELSE
    PERFORM ${authorize};
  END IF;`,
          check('authority', 'bulk'),
        ],
      ],
    )
  );
}

export function scaleReportControls179() {
  // Every control expects zero mismatches. Optimizing these FULL JOINs for
  // the first row selected a quadratic nested loop on the successful path.
  // Request the whole comparison, keeping all of its original predicates.
  const context = reviseFunction('crest_private.unclassified_report_context176(uuid,date,text)', [
    ['\n IF EXISTS(\n', '\n IF (SELECT count(*)>0 FROM (\n', 6],
    [
      "\n ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_",
      "\n ) invalid_rows) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_",
      6,
    ],
  ]);
  const sources = reviseFunction('crest_private.verify_owner_actual_return_report_sources(uuid,date)', [
    [
      'FOR event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<=through_on LOOP',
      `PERFORM crest_private.verify_report_expenses179(business,through_on);
 FOR event IN
   SELECT e.id FROM crest.financial_events e
   WHERE e.business_id=business AND e.effective_on<=through_on AND (
    e.template IS DISTINCT FROM 'P12' OR e.posted_expense_id IS NULL
    OR EXISTS (SELECT FROM crest.owner_funding_splits s WHERE (s.business_id,s.event_id)=(business,e.id))
    OR EXISTS (SELECT FROM crest.owner_custody_movements m WHERE (m.business_id,m.event_id)=(business,e.id) AND m.cause='cost')
   )
 LOOP`,
    ],
  ]);
  return context + sources + releasedReports();
}
