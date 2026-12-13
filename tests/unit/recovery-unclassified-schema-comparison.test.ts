import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {unclassified173SchemaPresentationRules as rules} from '../../src/tooling/unclassified173-schema-presentation-rules';
import {knownRecoveryPresentationMatches} from '../support/recovery-schema-comparison.mjs';

const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
function ddl(side:'original'|'restored',selected=rules){
 const tables=new Map<string,typeof rules[number][]>(),policies=[];
 for(const rule of selected){
  if(rule.kind==='constraint'){const key=rule.schema+'.'+rule.table;tables.set(key,[...tables.get(key)??[],rule]);}
  else policies.push(`-- Name: ${rule.table} ${rule.name}; Type: POLICY; Schema: ${rule.schema}; Owner: crest_schema_owner\n--\n\nCREATE POLICY ${rule.name} ON ${rule.schema}.${rule.table} FOR ${rule.field==='using'?'SELECT':'INSERT'} TO crest_finance_preview ${rule.field==='using'?'USING':'WITH CHECK'} (${rule[side]});\n`);
 }
 return [...tables.values()].map(group=>{const first=group[0]!;return `-- Name: ${first.table}; Type: TABLE; Schema: ${first.schema}; Owner: crest_schema_owner\n--\n\nCREATE TABLE ${first.schema}.${first.table} (\n    id uuid,\n${group.map(rule=>'    CONSTRAINT '+rule.name+' '+rule[side]).join(',\n')}\n);\nALTER TABLE ${first.schema}.${first.table} OWNER TO crest_schema_owner;\n`;}).join('\n')+policies.join('\n');
}
const source=ddl('original'),restored=ddl('restored');
it('compares all ten published constraint/policy presentation pairs inside their distinct owned objects',()=>{
 expect(rules).toHaveLength(10);expect(knownRecoveryPresentationMatches(source,restored,digest(source),[])).toBe(true);
 expect(knownRecoveryPresentationMatches(restored,source,digest(restored),[])).toBe(true);
 expect(()=>knownRecoveryPresentationMatches(source,restored,'0'.repeat(64),[])).toThrow('authenticated original schema differs');
});
it.each(rules.map(rule=>[rule.id,rule] as const))('retains every exact comparison for %s',(_id,rule)=>{
 const original=ddl('original',[rule]),recovered=ddl('restored',[rule]);
 expect(knownRecoveryPresentationMatches(original,recovered,digest(original),[])).toBe(true);
 for(const changed of [recovered.replace('Owner: crest_schema_owner','Owner: crest_web'),recovered.replace(rule.table,rule.table+'_other'),recovered+'GRANT ALL ON SCHEMA crest TO PUBLIC;\n',recovered.replace(rule.restored,rule.restored+' AND true')]){
  let accepted=false;try{accepted=knownRecoveryPresentationMatches(original,changed,digest(original),[]);}catch{/* Changed ownership, scope or expressions refuse. */}expect(accepted).toBe(false);
 }
});
it('refuses altered limits, null/actor guards, roles, duplicate objects and unrelated function changes',()=>{
 for(const changed of [restored.replace('<= 500','<= 501'),restored.replace('(reason IS NOT NULL)','(reason IS NULL)'),restored.replace('o.actor_id = audit_events.actor_id','o.created_by = audit_events.actor_id'),restored.replace('TO crest_finance_preview','TO PUBLIC'),restored+ddl('restored',[rules[0]!]),restored+'-- extra byte\n']){
  let accepted=false;try{accepted=knownRecoveryPresentationMatches(source,changed,digest(source),[]);}catch{/* Every unrelated change must refuse. */}expect(accepted).toBe(false);
 }
 const original=source+'CREATE FUNCTION crest_private.example() RETURNS text LANGUAGE sql AS $$SELECT '+rules[0]!.original+'$$;\n',modified=restored+'CREATE FUNCTION crest_private.example() RETURNS text LANGUAGE sql AS $$SELECT '+rules[0]!.restored+'$$;\n';
 expect(knownRecoveryPresentationMatches(original,modified,digest(original),[])).toBe(false);
});
