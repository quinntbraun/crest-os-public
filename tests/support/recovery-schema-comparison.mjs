import {retirementPresentation,manifestVersionPresentation} from '../../src/tooling/operations178-schema-presentation.ts';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {unclassified173SchemaPresentationRules} from '../../src/tooling/unclassified173-schema-presentation-rules.ts';

export function normalizedSchema(bytes,policyRoleSets=[]){
  // PG17's psql restriction nonce is intentionally random; retain every other
  // schema byte except the presentation order of verified Crest policy roles.
  let sql=bytes.toString().replace(/^\\(?:un)?restrict [A-Za-z0-9]+\r?$/gm,'');
  for(const {schemaName,tableName,policyName,roles} of policyRoleSets){
    if(!roles.every(role=>/^crest_[a-z_]+$/.test(role)))continue;
    assert(['crest','crest_private'].includes(schemaName));
    assert([tableName,policyName].every(name=>/^[a-z_][a-z0-9_]*$/.test(name)));
    const header=`-- Name: ${tableName} ${policyName}; Type: POLICY; Schema: ${schemaName}; Owner: crest_[a-z_]+`;
    const statement=`CREATE POLICY ${policyName} ON ${schemaName}\\.${tableName}(?: AS RESTRICTIVE)?(?: FOR (?:SELECT|INSERT|UPDATE|DELETE))? TO `;
    const line=new RegExp(`^(${header}\\n--\\n\\n${statement})(crest_[a-z_]+(?:, crest_[a-z_]+)+)(?= USING \\(| WITH CHECK \\(|;)`,'gm');
    let found=0;
    sql=sql.replace(line,(_match,prefix,listed)=>{
      assert.deepEqual(listed.split(', ').sort(),roles);
      found++;
      return prefix+roles.join(', ');
    });
    assert.equal(found,1,'dump must contain the exact policy entry');
  }
  return sql;
}
/**
 * @param {string} authenticatedSchema
 * @param {string} restoredSchema
 * @param {string} expectedDigest
 * @param {{schemaName:string,tableName:string,policyName:string,roles:string[]}[]} policyRoles
 */
export function legacyPolicyOrderMatches(authenticatedSchema,restoredSchema,expectedDigest,policyRoles){
 const digest=value=>createHash('sha256').update(value).digest('hex');
 assert.equal(digest(normalizedSchema(authenticatedSchema)),expectedDigest,'authenticated original schema differs');
 // normalizedSchema verifies each exact role set and policy entry before
 // ordering its presentation. Every other byte still participates in the hash.
 return digest(normalizedSchema(authenticatedSchema,policyRoles))===digest(normalizedSchema(restoredSchema,policyRoles));
}

// These four published constraints start with BETWEEN. PG's parser expands it
// to a nested AND; rereading pg_dump's explicit AND flattens that left branch.
// Map only the two exact public forms inside their unique owned TABLE block.
function knownRangePresentation(sql){
 const seen=[];
 for(const table of ['owner_capital_return_reversals','owner_actual_capital_returns','accounting_period_reopenings','accounting_period_closes']){
  const block=new RegExp('^-- Name: '+table+'; Type: TABLE; Schema: crest; Owner: crest_schema_owner\\r?\\n--\\r?\\n\\r?\\nCREATE TABLE crest\\.'+table+' \\(\\r?\\n[\\s\\S]*?^\\);','gm');
  const matches=[...sql.matchAll(block)];
  assert(matches.length<=1,'duplicate known constraint table');
  if(!matches.length)continue;
  const start='    CONSTRAINT '+table+'_reason_check CHECK (',tail=" AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
  const nested=start+'(((char_length(reason) >= 1) AND (char_length(reason) <= 1000))'+tail;
  const flat=start+'((char_length(reason) >= 1) AND (char_length(reason) <= 1000)'+tail;
  let count=0;
  const original=matches[0][0],canonical=original.split('\n').map(line=>{
   const cr=line.endsWith('\r')?'\r':'',body=cr?line.slice(0,-1):line,suffix=body.endsWith(',')?',':'',value=suffix?body.slice(0,-1):body;
   if(value!==nested&&value!==flat)return line;
   count++;return flat+suffix+cr;
  }).join('\n');
  assert(count<=1,'duplicate known range constraint');
  // A different public revision is left byte-exact, never normalized by name.
  if(!count)continue;
  seen.push(table);sql=sql.slice(0,matches[0].index)+canonical+sql.slice(matches[0].index+original.length);
 }
 return {sql,seen};
}

// The published alias policy's three-column equality expands to a nested AND.
// Only its two exact observed line hashes are equivalent; all surrounding
// ownership, target-role, business/actor/operation and command guards remain.
function knownAliasPolicyPresentation(sql){
 const pattern=/^-- Name: owner_external_alias_actions external_alias_append; Type: POLICY; Schema: crest; Owner: crest_schema_owner\r?\n--\r?\n\r?\nCREATE POLICY external_alias_append ON crest\.owner_external_alias_actions FOR INSERT TO crest_finance_account_owner WITH CHECK \([\s\S]*?;/gm;
 const matches=[...sql.matchAll(pattern)];assert(matches.length<=1,'duplicate known alias policy');
 if(!matches.length)return {sql,seen:false};
 let count=0;const original=matches[0][0],canonical=original.split('\n').map(line=>{
  const fingerprint=createHash('sha256').update(line).digest('hex');
  if(!['7ae257f3579882906465cfe09946774ae7ad2d16f519b257de825d49f9e003a3','1e3b66d5405d743a79635fca9689a92f7170b359b71d1a0ffa5fd69cd656e5d7'].includes(fingerprint))return line;
  count++;return '/* verified published external-alias tuple predicate */';
 }).join('\n');
 assert(count<=1,'duplicate known alias predicate');
 return {sql:sql.slice(0,matches[0].index)+canonical+sql.slice(matches[0].index+original.length),seen:count===1};
}

// Reuse the exact published expression pairs already checked by the catalog
// verifier. Scope each replacement to its unique owned TABLE/POLICY statement;
// all roles, surrounding predicates, grants and other bytes remain compared.
function knownUnclassifiedPresentation(sql){
 const seen=[];
 for(const rule of [...unclassified173SchemaPresentationRules,...retirementPresentation('unclassified_inflow'),...retirementPresentation('inflow_return'),manifestVersionPresentation]){
  const policy=rule.kind==='policy',identity=rule.table+(policy?' '+rule.name:''),type=policy?'POLICY':'TABLE';
  const start='^-- Name: '+identity+'; Type: '+type+'; Schema: '+rule.schema+'; Owner: crest_schema_owner\\r?\\n--\\r?\\n\\r?\\n';
  const statement=policy?'CREATE POLICY '+rule.name+' ON '+rule.schema+'\\.'+rule.table+'[\\s\\S]*?;':'CREATE TABLE '+rule.schema+'\\.'+rule.table+' \\(\\r?\\n[\\s\\S]*?^\\);';
  const matches=[...sql.matchAll(new RegExp(start+statement,'gm'))];assert(matches.length<=1,'duplicate known unclassified object');
  if(!matches.length)continue;
  const original=matches[0][0];let count=0,canonical;
  if(policy){
   canonical=original;
   for(const expression of [rule.original,rule.restored]){
    const occurrences=original.split(expression).length-1;count+=occurrences;
    if(occurrences===1)canonical=original.replace(expression,rule.original);
   }
  }else canonical=original.split('\n').map(line=>{
   const cr=line.endsWith('\r')?'\r':'',body=cr?line.slice(0,-1):line,suffix=body.endsWith(',')?',':'',value=suffix?body.slice(0,-1):body,prefix='    CONSTRAINT '+rule.name+' ';
   if(value!==prefix+rule.original&&value!==prefix+rule.restored)return line;
   count++;return prefix+rule.original+suffix+cr;
  }).join('\n');
  assert(count<=1,'duplicate known unclassified expression');
  if(!count)continue;
  seen.push(rule.id);sql=sql.slice(0,matches[0].index)+canonical+sql.slice(matches[0].index+original.length);
 }
 return {sql,seen};
}

export function knownRecoveryPresentationMatches(authenticatedSchema,restoredSchema,expectedDigest,policyRoles){
 const original=normalizedSchema(authenticatedSchema,policyRoles),restored=normalizedSchema(restoredSchema,policyRoles);
 assert.equal(createHash('sha256').update(original).digest('hex'),expectedDigest,'authenticated original schema differs');
 const before=knownRangePresentation(original),after=knownRangePresentation(restored);
 assert.deepEqual(before.seen,after.seen,'known constraint table set differs');
 const sourcePolicy=knownAliasPolicyPresentation(before.sql),restoredPolicy=knownAliasPolicyPresentation(after.sql);
 assert.equal(sourcePolicy.seen,restoredPolicy.seen,'known alias policy coverage differs');
 const sourceUnclassified=knownUnclassifiedPresentation(sourcePolicy.sql),restoredUnclassified=knownUnclassifiedPresentation(restoredPolicy.sql);
 assert.deepEqual(sourceUnclassified.seen,restoredUnclassified.seen,'known unclassified object coverage differs');
 return (before.seen.length>0||sourcePolicy.seen||sourceUnclassified.seen.length>0)&&sourceUnclassified.sql===restoredUnclassified.sql;
}
