import {it,expect} from 'vitest';
import {replayCapitalSourceCapacity as replay} from '../../src/bookkeeping/capital-source-capacity';
const root={basisCents:'100',residualCents:'20',startsOn:'2026-01-01',groupSequence:'1',asOfOn:'2026-12-31'};
type Change=Parameters<typeof replay>[1][number];
const change=(index:number,kind:Change['kind'],cents:string,effectiveOn='2026-02-01',sequence=index+1):Change=>({id:'9750894a-a96f-49c0-82f4-'+String(index).padStart(12,'0'),kind,cents,effectiveOn,groupSequence:String(sequence)});
it('conserves basis, recognized amount and reserve through partial corrections',()=>{expect(replay(root,[change(1,'recognize','30'),change(2,'recognition_reverse','10','2026-03-01'),change(3,'basis_reverse','20','2026-04-01')])).toEqual({basisCents:'80',recognizedCents:'20',residualCents:'20',availableCents:'40',recordedCarryingCents:'60',verifiedCarryingValue:false});});
it('allows full basis removal after recognition is reversed and releases only its reserve',()=>{expect(replay(root,[change(1,'recognize','30'),change(2,'recognition_reverse','30'),change(3,'basis_reverse','100')]).recordedCarryingCents).toBe('0');});
it('refuses recognition beyond the remaining basis and residual',()=>{expect(()=>replay(root,[change(1,'recognize','81')])).toThrow('CAPITAL_SOURCE_CAPACITY_REQUIRED');});
it('refuses a backdated recognition prefix even when final totals fit',()=>{expect(()=>replay({...root,residualCents:'0'},[change(1,'recognize','60','2026-02-01'),change(2,'recognition_reverse','60','2026-03-01'),change(3,'recognize','60','2026-01-15')])).toThrow();});
it('refuses a backdated basis reduction that invalidates an earlier carrying value',()=>{expect(()=>replay({...root,residualCents:'0'},[change(1,'recognize','60','2026-02-01'),change(2,'recognition_reverse','20','2026-03-01'),change(3,'basis_reverse','50','2026-01-15')])).toThrow();});
it('refuses a negative dated recognition prefix',()=>{expect(()=>replay({...root,residualCents:'0'},[change(1,'recognize','20','2026-02-01'),change(2,'recognition_reverse','20','2026-01-15')])).toThrow();});
it('evaluates complete committed groups without treating components as independent commits',()=>{expect(replay(root,[change(1,'recognize','60'),change(2,'recognition_reverse','60','2026-03-01',3),change(3,'recognize','60','2026-03-01',3)]).recognizedCents).toBe('60');});
it('preserves large exact values',()=>{expect(replay({...root,basisCents:'9007199254740993',residualCents:'1'},[change(1,'recognize','9007199254740992')]).recordedCarryingCents).toBe('1');});
it.each(['sameGroupAsRoot','duplicate','future','unknownKind','fraction','wrongOrder'])('refuses malformed chronology or amounts: %s',kind=>{
 const first=change(1,'recognize','1'),second=change(2,'recognize','1');
 const input=kind==='sameGroupAsRoot'?[{...first,groupSequence:'1'}]:kind==='duplicate'?[first,{...second,id:first.id}]:kind==='future'?[{...first,effectiveOn:'2027-01-01'}]:kind==='unknownKind'?[{...first,kind:'unknown' as Change['kind']}]:kind==='fraction'?[{...first,cents:'1.1'}]:[second,first];
 expect(()=>replay(root,input)).toThrow();
});
