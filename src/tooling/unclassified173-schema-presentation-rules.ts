// Exact PostgreSQL17 pg_dump presentation pairs observed on the held173 SQL.
// No arbitrary SQL normalization or permission/validation change is permitted.
export const unclassified173SchemaPresentationRules=Object.freeze(([
  {
    "id": "crest.unclassified_expense_resolutions.unclassified_expense_resolutions_description_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_expense_resolutions",
    "name": "unclassified_expense_resolutions_description_check",
    "field": "definition",
    "original": "CHECK ((((char_length(description) >= 1) AND (char_length(description) <= 500)) AND (btrim(description) = description) AND (description !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(description) >= 1) AND (char_length(description) <= 500) AND (btrim(description) = description) AND (description !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest.unclassified_capital_resolutions.unclassified_expense_resolutions_description_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_capital_resolutions",
    "name": "unclassified_expense_resolutions_description_check",
    "field": "definition",
    "original": "CHECK ((((char_length(description) >= 1) AND (char_length(description) <= 500)) AND (btrim(description) = description) AND (description !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(description) >= 1) AND (char_length(description) <= 500) AND (btrim(description) = description) AND (description !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest.unclassified_money_items.unclassified_money_items_approval_reference_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_money_items",
    "name": "unclassified_money_items_approval_reference_check",
    "field": "definition",
    "original": "CHECK ((((char_length(approval_reference) >= 1) AND (char_length(approval_reference) <= 200)) AND (approval_reference = btrim(approval_reference)) AND (approval_reference !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(approval_reference) >= 1) AND (char_length(approval_reference) <= 200) AND (approval_reference = btrim(approval_reference)) AND (approval_reference !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest.unclassified_money_items.unclassified_money_items_evidence_reference_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_money_items",
    "name": "unclassified_money_items_evidence_reference_check",
    "field": "definition",
    "original": "CHECK ((((char_length(evidence_reference) >= 1) AND (char_length(evidence_reference) <= 200)) AND (evidence_reference = btrim(evidence_reference)) AND (evidence_reference !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(evidence_reference) >= 1) AND (char_length(evidence_reference) <= 200) AND (evidence_reference = btrim(evidence_reference)) AND (evidence_reference !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest.unclassified_money_items.unclassified_money_items_reason_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_money_items",
    "name": "unclassified_money_items_reason_check",
    "field": "definition",
    "original": "CHECK ((((char_length(reason) >= 1) AND (char_length(reason) <= 1000)) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 1000) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest.unclassified_money_items.unclassified_money_items_resolution_reason_check",
    "kind": "constraint",
    "schema": "crest",
    "table": "unclassified_money_items",
    "name": "unclassified_money_items_resolution_reason_check",
    "field": "definition",
    "original": "CHECK ((((char_length(resolution_reason) >= 1) AND (char_length(resolution_reason) <= 1000)) AND (resolution_reason = btrim(resolution_reason)) AND (resolution_reason !~ '[[:cntrl:]]'::text)))",
    "restored": "CHECK (((char_length(resolution_reason) >= 1) AND (char_length(resolution_reason) <= 1000) AND (resolution_reason = btrim(resolution_reason)) AND (resolution_reason !~ '[[:cntrl:]]'::text)))"
  },
  {
    "id": "crest_private.audit_events.unclassified_outflow_retire_audit_append",
    "kind": "policy",
    "schema": "crest_private",
    "table": "audit_events",
    "name": "unclassified_outflow_retire_audit_append",
    "field": "check",
    "original": "((entity_kind = 'operations'::text) AND (entity_version = 1) AND (action = 'retire'::text) AND (origin = 'manual'::text) AND (import_row_id IS NULL) AND (reason IS NOT NULL) AND (business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (actor_id = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (created_by = actor_id) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE (((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.actor_id = audit_events.actor_id) AND (o.id = audit_events.entity_id)) AND (o.command_type = 'finance.unclassified_outflow.retire'::text) AND (o.state = 'pending'::text)))))",
    "restored": "((entity_kind = 'operations'::text) AND (entity_version = 1) AND (action = 'retire'::text) AND (origin = 'manual'::text) AND (import_row_id IS NULL) AND (reason IS NOT NULL) AND (business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (actor_id = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (created_by = actor_id) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE ((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.actor_id = audit_events.actor_id) AND (o.id = audit_events.entity_id) AND (o.command_type = 'finance.unclassified_outflow.retire'::text) AND (o.state = 'pending'::text)))))"
  },
  {
    "id": "crest_private.audit_events.unclassified_outflow_retire_audit_read",
    "kind": "policy",
    "schema": "crest_private",
    "table": "audit_events",
    "name": "unclassified_outflow_retire_audit_read",
    "field": "using",
    "original": "((entity_kind = 'operations'::text) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE (((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.id = audit_events.entity_id)) AND (o.command_type = 'finance.unclassified_outflow.retire'::text)))))",
    "restored": "((entity_kind = 'operations'::text) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE ((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.id = audit_events.entity_id) AND (o.command_type = 'finance.unclassified_outflow.retire'::text)))))"
  },
  {
    "id": "crest_private.audit_events.unclassified_resolution_retire_audit_append",
    "kind": "policy",
    "schema": "crest_private",
    "table": "audit_events",
    "name": "unclassified_resolution_retire_audit_append",
    "field": "check",
    "original": "((entity_kind = 'operations'::text) AND (entity_version = 1) AND (action = 'retire'::text) AND (origin = 'manual'::text) AND (import_row_id IS NULL) AND (reason IS NOT NULL) AND (business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (actor_id = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (created_by = actor_id) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE (((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.actor_id = audit_events.actor_id) AND (o.id = audit_events.entity_id)) AND (o.command_type = 'finance.unclassified_resolution.retire'::text) AND (o.state = 'pending'::text)))))",
    "restored": "((entity_kind = 'operations'::text) AND (entity_version = 1) AND (action = 'retire'::text) AND (origin = 'manual'::text) AND (import_row_id IS NULL) AND (reason IS NOT NULL) AND (business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (actor_id = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (created_by = actor_id) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE ((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.actor_id = audit_events.actor_id) AND (o.id = audit_events.entity_id) AND (o.command_type = 'finance.unclassified_resolution.retire'::text) AND (o.state = 'pending'::text)))))"
  },
  {
    "id": "crest_private.audit_events.unclassified_resolution_retire_audit_read",
    "kind": "policy",
    "schema": "crest_private",
    "table": "audit_events",
    "name": "unclassified_resolution_retire_audit_read",
    "field": "using",
    "original": "((entity_kind = 'operations'::text) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE (((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.id = audit_events.entity_id)) AND (o.command_type = 'finance.unclassified_resolution.retire'::text)))))",
    "restored": "((entity_kind = 'operations'::text) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE ((o.business_id = audit_events.business_id) AND (o.operation_id = audit_events.operation_id) AND (o.id = audit_events.entity_id) AND (o.command_type = 'finance.unclassified_resolution.retire'::text)))))"
  }
] as const).map(rule=>Object.freeze(rule)));

export function normalizeUnclassified173Expression(id:string,value:unknown){
 const rule=unclassified173SchemaPresentationRules.find(item=>item.id===id);
 if(!rule||(value!==rule.original&&value!==rule.restored))throw Error('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
 return rule.original;
}
