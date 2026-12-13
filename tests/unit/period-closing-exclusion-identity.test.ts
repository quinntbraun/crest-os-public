import {it,expect} from 'vitest';
import {periodClosingExclusionIdentityMatches as matches} from '../../src/tooling/period-closing-exclusion-identity.ts';
const source={incidentId:'incident',operationId:'source-operation',pointId:'point',database:'source',endpoint:'a'.repeat(64)};
const target={incidentId:'incident',operationId:'target-operation',comparison:{pointId:'point',sourceDatabase:'source',sourceEndpoint:source.endpoint,endpoint:'b'.repeat(64)}};
it('joins only the original source and a different target under one incident and point',()=>{expect(matches(source,target)).toBe(true);});
it('rejects cross-incident, cross-point, different source and reused operation joins',()=>{
 for(const changed of [{...source,incidentId:'other'},{...source,pointId:'other'},{...source,database:'other'},{...source,endpoint:'c'.repeat(64)},{...source,operationId:target.operationId}])expect(matches(changed,target)).toBe(false);
});
it('does not invent legacy source identity or accept the source itself as a target',()=>{
 expect(matches(source,{...target,comparison:{...target.comparison,sourceEndpoint:null}})).toBe(false);
 expect(matches(source,{...target,comparison:{...target.comparison,endpoint:source.endpoint}})).toBe(false);
});
