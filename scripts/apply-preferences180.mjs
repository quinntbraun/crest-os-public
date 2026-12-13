import { reviseFunction } from './reviewed-function177.mjs';

const owner = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,integer,uuid,bigint,jsonb';
const initial = 'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}';

// Keep the original audited completion graph and its message/template keys.
// Only create another version when the approved copy has actually changed.
// A disabled upstream template stays disabled. No customer text is sent.
export function applyPreferences180() {
  return (
    reviseFunction('crest_commands.complete_job(' + owner + ')', [
      ['template crest.message_templates;', 'template crest.message_templates;approved_copy text;'],
      [
        'IF template.id IS NULL THEN',
        `PERFORM pg_advisory_xact_lock_shared(hashtextextended('crest.profile/1:'||requested_business::text,180));
    SELECT prefs.preferences->>'reviewTemplate' INTO approved_copy FROM crest.owner_preferences prefs
      WHERE prefs.business_id=requested_business ORDER BY prefs.revision DESC LIMIT 1;
    IF FOUND THEN approved_copy:=coalesce(approved_copy,'${initial}');
    ELSE approved_copy:=coalesce(template.body_template,'${initial}'); END IF;
    IF template.id IS NULL OR (template.active AND template.body_template<>approved_copy) THEN`,
      ],
      [
        `'review_request',1,'${initial}',true,expected_actor,requested_operation`,
        `'review_request',coalesce(template.sequence,0)+1,approved_copy,true,expected_actor,requested_operation`,
      ],
    ]) +
    reviseFunction('crest_private.check_completed_job_graph(uuid,uuid,uuid)', [
      [
        `purpose<>'review_request' OR sequence<>1 OR NOT active OR body_template<>'${initial}' OR r.message_id IS NULL`,
        `purpose<>'review_request' OR id IS DISTINCT FROM m.template_version_id OR NOT active OR r.message_id IS NULL
       OR sequence<>(SELECT coalesce(max(prior.sequence),0)+1 FROM crest.message_templates prior
          WHERE prior.business_id=business AND prior.purpose='review_request' AND prior.sequence<t.sequence)
       OR body_template<>coalesce((SELECT prefs.preferences->>'reviewTemplate' FROM crest.owner_preferences prefs
          WHERE prefs.business_id=business AND prefs.effective_at<=t.created_at ORDER BY prefs.revision DESC LIMIT 1),'${initial}')`,
      ],
    ])
  );
}
