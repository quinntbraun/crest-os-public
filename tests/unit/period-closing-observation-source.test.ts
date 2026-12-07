import {it,expect} from 'vitest';
import {periodClosingObservationSource} from '../../src/tooling/period-closing-observation-source.ts';
it('keeps historical observations readable without inventing a source identity',()=>{
 expect(periodClosingObservationSource({profile:'crest.period-closing-recovery-observation.v1'})).toBeNull();
 expect(()=>periodClosingObservationSource({profile:'crest.period-closing-recovery-observation.v1',sourceEndpoint:'a'.repeat(64)})).toThrow();
});
it('extracts only an explicit authenticated-format v2 endpoint fingerprint',()=>{
 const sourceEndpoint='a'.repeat(64);expect(periodClosingObservationSource({profile:'crest.period-closing-recovery-observation.v2',sourceEndpoint})).toBe(sourceEndpoint);
 for(const endpoint of [undefined,null,'postgresql://private.invalid/db','A'.repeat(64),'a'.repeat(63)])expect(()=>periodClosingObservationSource({profile:'crest.period-closing-recovery-observation.v2',sourceEndpoint:endpoint})).toThrow();
});
it('refuses unsupported versions and inherited identity fields',()=>{
 expect(()=>periodClosingObservationSource({profile:'crest.period-closing-recovery-observation.v3',sourceEndpoint:'a'.repeat(64)})).toThrow();
 expect(()=>periodClosingObservationSource(Object.assign(Object.create({sourceEndpoint:'a'.repeat(64)}),{profile:'crest.period-closing-recovery-observation.v2'}))).toThrow();
});
it('requires an explicit bounded v3 projection with consistent counts and hashes',()=>{
 const sourceEndpoint='a'.repeat(64),schema={objectCount:100,sha256:'b'.repeat(64)},projection={profile:'crest.inactive-runtime-schema-memberships.v1',excludedCount:3,unprojectedObjectCount:103,unprojectedSha256:'c'.repeat(64)},value={profile:'crest.period-closing-recovery-observation.v3',sourceEndpoint,schema,schemaRuntimeMemberships:projection};
 expect(periodClosingObservationSource(value)).toBe(sourceEndpoint);
 for(const change of [{excludedCount:-1},{excludedCount:65},{excludedCount:1.5},{unprojectedObjectCount:104},{unprojectedSha256:'bad'},{extra:true},{profile:'unknown'}])expect(()=>periodClosingObservationSource({...value,schemaRuntimeMemberships:{...projection,...change}})).toThrow();
 expect(()=>periodClosingObservationSource({...value,schemaRuntimeMemberships:{...projection,excludedCount:0,unprojectedObjectCount:100}})).toThrow();
 expect(periodClosingObservationSource({...value,schemaRuntimeMemberships:{...projection,excludedCount:0,unprojectedObjectCount:100,unprojectedSha256:schema.sha256}})).toBe(sourceEndpoint);
 for(const profile of ['crest.period-closing-recovery-observation.v1','crest.period-closing-recovery-observation.v2'])expect(()=>periodClosingObservationSource({...value,profile})).toThrow();
 expect(()=>periodClosingObservationSource({...value,schemaRuntimeMemberships:Object.create(projection)})).toThrow();
});
