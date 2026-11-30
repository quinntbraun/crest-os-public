import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {knownRecoveryPresentationMatches} from '../support/recovery-schema-comparison.mjs';
import alias from '../fixtures/recovery-external-alias-policy.json' with {type:'json'};

const tables=['owner_capital_return_reversals','owner_actual_capital_returns','accounting_period_reopenings'];
const constraint=(table:string,nested:boolean)=>'    CONSTRAINT '+table+"_reason_check CHECK ("+(nested?'(':'')+"((char_length(reason) >= 1) AND (char_length(reason) <= 1000)"+(nested?')':'')+" AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
const block=(table:string,nested:boolean)=>`-- Name: ${table}; Type: TABLE; Schema: crest; Owner: crest_schema_owner
--

CREATE TABLE crest.${table} (
    reason text NOT NULL,
${constraint(table,nested)}
);
ALTER TABLE crest.${table} OWNER TO crest_schema_owner;
`;
const source=tables.map(table=>block(table,true)).join('\n'),restored=tables.map(table=>block(table,false)).join('\n');
const digest=(value:string)=>createHash('sha256').update(value).digest('hex');

it('binds the observed source and restored reason forms to their exact native fingerprints',()=>{
 expect(digest(constraint('owner_actual_capital_returns',true))).toBe('bec09a524d09318d5d3e3c3703a270e3c8b20774170bfb85a823e9e0e5172205');
 expect(digest(constraint('owner_actual_capital_returns',false))).toBe('bbde60fa5f368bf776e42a0d57886fa74bbe353c13dde36c6b17c6fde4019546');
 expect(knownRecoveryPresentationMatches(source,restored,digest(source),[])).toBe(true);
 expect(()=>knownRecoveryPresentationMatches(restored,source,digest(source),[])).toThrow('authenticated original schema differs');
});

it('preserves every unrelated byte and refuses changed rules, authorities and unknown constraints',()=>{
 for(const changed of [restored.replace('<= 1000','<= 1001'),restored.replace('btrim(reason)','reason'),restored.replace("!~ '[[:cntrl:]]'","~ '[[:cntrl:]]'"),restored.replace('reason text NOT NULL','reason text'),restored+'GRANT ALL ON crest.owner_actual_capital_returns TO PUBLIC;\n',restored+'-- extra byte\n']){
  let accepted=false;try{accepted=knownRecoveryPresentationMatches(source,changed,digest(source),[]);}catch{/* Refusal is expected. */}expect(accepted).toBe(false);
 }
 expect(()=>knownRecoveryPresentationMatches(source,restored.replace('Owner: crest_schema_owner','Owner: other'),digest(source),[])).toThrow();
 expect(knownRecoveryPresentationMatches('SELECT 1;','SELECT 1;',digest('SELECT 1;'),[])).toBe(false);
});

it('requires a unique owned table block and identical table coverage',()=>{
 expect(()=>knownRecoveryPresentationMatches(source,restored+block(tables[0]!,false),digest(source),[])).toThrow('duplicate known constraint table');
 expect(()=>knownRecoveryPresentationMatches(source,restored.replace(block(tables[2]!,false),''),digest(source),[])).toThrow('known constraint table set differs');
});

it('never normalizes the same text inside an unrelated function body',()=>{
 const original=source+'CREATE FUNCTION crest_private.example() RETURNS text LANGUAGE sql AS $$SELECT '+JSON.stringify(constraint(tables[0]!,true))+'$$;\n';
 const modified=restored+'CREATE FUNCTION crest_private.example() RETURNS text LANGUAGE sql AS $$SELECT '+JSON.stringify(constraint(tables[0]!,false))+'$$;\n';
 expect(knownRecoveryPresentationMatches(original,modified,digest(original),[])).toBe(false);
});

it('accepts only the published external-alias tuple-parenthesis pair together with the known ranges',()=>{
 const original=source+alias.source,restoredSchema=restored+alias.restored;
 expect(knownRecoveryPresentationMatches(original,restoredSchema,digest(original),[])).toBe(true);
 for(const modified of [alias.restored.replace('o.actor_id','o.created_by'),alias.restored.replace("'pending'","'committed'"),alias.restored.replace('TO crest_finance_account_owner','TO crest_web'),alias.restored.replace("'crest.business_id'","'crest.actor_id'"),alias.restored.replace(' AND ',' OR ')]){
  let accepted=false;try{accepted=knownRecoveryPresentationMatches(original,restored+modified,digest(original),[]);}catch{/* Exact guard changes refuse. */}expect(accepted).toBe(false);
 }
 expect(()=>knownRecoveryPresentationMatches(original,restoredSchema+'\n'+alias.restored,digest(original),[])).toThrow('duplicate known alias policy');
});
