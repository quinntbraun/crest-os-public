import {unclassified173SchemaPresentationRules} from './unclassified173-schema-presentation-rules.ts';

// pg_restore flattens exactly one conjunction. Keep the full policy name,
// relation and command in the comparison, including the dot in the return verb.
export function retirementPresentation(policy:'unclassified_inflow'|'inflow_return'){
 const command = policy === 'inflow_return' ? 'unclassified_inflow.return' : 'unclassified_inflow';
 return unclassified173SchemaPresentationRules
    .filter(rule=>rule.id.includes('.unclassified_outflow_retire_audit_'))
    .map(rule=>Object.freeze({...rule,
      id:rule.id.replace('unclassified_outflow',policy),
      name:rule.name.replace('unclassified_outflow',policy),
      original:rule.original.replaceAll('unclassified_outflow',command),
      restored:rule.restored.replaceAll('unclassified_outflow',command),
    }));
}

// PostgreSQL prints BETWEEN as two comparisons. Restoring that SQL flattens
// only the parentheses enclosing those comparisons on this one constraint.
export const manifestVersionPresentation=Object.freeze({
  id:'crest.backup_runs.backup_runs_manifest_version_id_check',
  kind:'constraint' as const,
  schema:'crest',
  table:'backup_runs',
  name:'backup_runs_manifest_version_id_check',
  field:'definition' as const,
  original:"CHECK (((manifest_version_id IS NULL) OR (((length(manifest_version_id) >= 1) AND (length(manifest_version_id) <= 1024)) AND (manifest_version_id !~ '[[:space:][:cntrl:]]'::text) AND (manifest_version_id <> 'null'::text))))",
  restored:"CHECK (((manifest_version_id IS NULL) OR ((length(manifest_version_id) >= 1) AND (length(manifest_version_id) <= 1024) AND (manifest_version_id !~ '[[:space:][:cntrl:]]'::text) AND (manifest_version_id <> 'null'::text))))",
});
