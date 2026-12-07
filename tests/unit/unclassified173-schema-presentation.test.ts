import {describe,it,expect} from 'vitest';
import {normalizeUnclassified173Expression,unclassified173SchemaPresentationRules as rules} from '../../src/tooling/unclassified173-schema-presentation-rules.ts';

describe('exact held173 PostgreSQL presentation pairs',()=>{
 for(const rule of rules){
  it('recognizes only the two observed forms of '+rule.id,()=>{
   expect(rule.original).not.toBe(rule.restored);
   expect(normalizeUnclassified173Expression(rule.id,rule.original)).toBe(rule.original);
   expect(normalizeUnclassified173Expression(rule.id,rule.restored)).toBe(rule.original);
   expect(rule.original.replace(/[()\s]/g,'')).toBe(rule.restored.replace(/[()\s]/g,''));
  });
  it('refuses altered predicates and unknown identities for '+rule.id,()=>{
   expect(()=>normalizeUnclassified173Expression(rule.id,rule.restored.replace('AND','OR'))).toThrow('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
   expect(()=>normalizeUnclassified173Expression(rule.id,' '+rule.restored)).toThrow('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
   expect(()=>normalizeUnclassified173Expression(rule.id+'.unknown',rule.restored)).toThrow('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
   expect(()=>normalizeUnclassified173Expression(rule.id,undefined)).toThrow('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
   if(rule.kind==='constraint'){
    const changedLimit=rule.restored.replace(/<= (\d+)/,(_match,digits)=>'<= '+(Number(digits)+1));
    expect(changedLimit).not.toBe(rule.restored);
    expect(()=>normalizeUnclassified173Expression(rule.id,changedLimit)).toThrow('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');
   }
  });
 }
});
