import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {periodCloseSourceReaders} from '../../src/bookkeeping/period-close-source-snapshot';
import {verifyPeriodClosingComponentFingerprints as verify} from '../../src/bookkeeping/period-closing-component-fingerprints';
type Obj=Record<string,unknown>;
const names=Object.keys(periodCloseSourceReaders),hashed=names.filter(n=>n!=='physicalCounts');
function fixture(){const components:Record<string,Obj>=Object.fromEntries(names.map(name=>[name,{profile:name,rows:[]}])),receipt={cutoverId:'original-cutover',approvalId:'original-approval',cutoverOn:'2026-10-01',timeZone:'UTC'},snapshot={components,opening:{state:'recorded',receipt}};
 components.costs!.approvedCutover={...receipt};components.balances!.observedBusinessOn='2026-11-05';
 function rehash(name:string){const body=components[name]!;body.sourceSha256=createHash('sha256').update(postgresJsonb(Object.fromEntries(Object.entries(body).filter(([key])=>key!=='sourceSha256'&&(name!=='balances'||key!=='observedBusinessOn'))))).digest('hex');}
 for(const name of hashed)rehash(name);components.physicalCounts!.sourceSha256=components.balances!.sourceSha256;return {components,snapshot,rehash,run:()=>verify(snapshot)};
}
it('checks all seventeen body hashes plus the physical-count balance reference',()=>{expect(fixture().run()).toMatchObject({canonicalComponentFingerprintsChecked:17,physicalCountBalanceReferenceVerified:true,costOpeningReferenceVerified:true,sourceAuthenticityVerified:false});});
it.each(hashed)('refuses an arbitrary fingerprint for %s',name=>{const f=fixture();f.components[name]!.sourceSha256='f'.repeat(64);expect(()=>f.run()).toThrow('PERIOD_CLOSING_COMPONENT_FINGERPRINT_REQUIRED');});
it.each(['workflow','costs','workDisclosures','balanceReviews'])('refuses changed %s content retaining its old fingerprint',name=>{const f=fixture();f.components[name]!.rows=[{changed:true}];expect(()=>f.run()).toThrow();});
it('requires the entire declared component set',()=>{const f=fixture();delete f.components.workflow;expect(()=>f.run()).toThrow();const g=fixture();g.components.extra={};expect(()=>g.run()).toThrow();});
it('preserves the registered exclusion of the balance observation day',()=>{const f=fixture();f.components.balances!.observedBusinessOn='2026-11-06';expect(f.run().canonicalComponentFingerprintsChecked).toBe(17);});
it('does not treat the count register reference as a checksum of the count rows',()=>{const f=fixture();f.components.physicalCounts!.sourceSha256='e'.repeat(64);expect(()=>f.run()).toThrow();});
it('refuses a rehashed cost inventory referring to a different opening approval',()=>{const f=fixture();(f.components.costs!.approvedCutover as Obj).approvalId='substituted-approval';f.rehash('costs');expect(()=>f.run()).toThrow();});
