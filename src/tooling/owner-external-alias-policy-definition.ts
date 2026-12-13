// PostgreSQL17 preserves a nested conjunction on initial creation, then
// flattens it when reparsing pg_dump. Admit only these two exact predicates
// for the named append policy; never normalize arbitrary SQL.
export const ownerExternalAliasAppendPolicy='crest.owner_external_alias_actions.external_alias_append';
const nested="((business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (created_by = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE (((o.business_id = owner_external_alias_actions.business_id) AND (o.operation_id = owner_external_alias_actions.operation_id) AND (o.actor_id = owner_external_alias_actions.created_by)) AND (o.state = 'pending'::text) AND (o.command_type = ('finance.owner.external_alias.'::text || owner_external_alias_actions.action_kind))))))";
const flat="((business_id = (NULLIF(current_setting('crest.business_id'::text, true), ''::text))::uuid) AND (created_by = (NULLIF(current_setting('crest.actor_id'::text, true), ''::text))::uuid) AND (operation_id = (NULLIF(current_setting('crest.operation_id'::text, true), ''::text))::uuid) AND (EXISTS ( SELECT\n   FROM crest_private.operations o\n  WHERE ((o.business_id = owner_external_alias_actions.business_id) AND (o.operation_id = owner_external_alias_actions.operation_id) AND (o.actor_id = owner_external_alias_actions.created_by) AND (o.state = 'pending'::text) AND (o.command_type = ('finance.owner.external_alias.'::text || owner_external_alias_actions.action_kind))))))";
export function normalizeOwnerExternalAliasAppendPolicy(value:unknown){
 if(value!==nested&&value!==flat)throw Error('OWNER_ALIAS_APPEND_POLICY_REVIEW_REQUIRED');
 return nested;
}
