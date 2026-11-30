import {expect,it} from 'vitest';
import {normalizeOwnerOpeningReasonDefinition,normalizeOwnerOpeningReasonDump} from '../../src/tooling/owner-opening-reason-definition';
const nested="CHECK ((((char_length(reason) >= 1) AND (char_length(reason) <= 1000)) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
const flat="CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 1000) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
const dump=(definition:string,table='owner_capital_return_reversals')=>'-- Name: '+table+'; Type: TABLE; Schema: crest; Owner: crest_schema_owner\n--\n\nCREATE TABLE crest.'+table+' (\n    reason text NOT NULL,\n    CONSTRAINT owner_capital_return_reversals_reason_check '+definition+'\n);\n';
it('normalizes only the two observed equivalent PostgreSQL AND forms',()=>{
 expect(normalizeOwnerOpeningReasonDefinition(flat)).toBe(nested);
 expect(normalizeOwnerOpeningReasonDefinition(nested)).toBe(nested);
 expect(normalizeOwnerOpeningReasonDump(dump(flat))).toBe(dump(nested));
});
it('refuses changed bounds, boolean operations, trimming and control-character rules',()=>{
 for(const changed of [flat.replace('1000','1001'),flat.replace(' AND ',' OR '),flat.replace('btrim(reason)','reason'),flat.replace('!~','~')]){
  expect(()=>normalizeOwnerOpeningReasonDefinition(changed)).toThrow();
  expect(()=>normalizeOwnerOpeningReasonDump(dump(changed))).toThrow();
 }
});
it('requires exactly the named table and constraint and retains all other bytes',()=>{
 expect(()=>normalizeOwnerOpeningReasonDump(dump(flat,'other_table'))).toThrow();
 expect(()=>normalizeOwnerOpeningReasonDump(dump(flat)+dump(flat))).toThrow();
 expect(()=>normalizeOwnerOpeningReasonDump(dump(flat).replace('_reason_check','_other_check'))).toThrow();
 const other='-- Name: other; Type: TABLE; Schema: crest; Owner: crest_schema_owner\nCREATE TABLE crest.other (amount bigint);\n';
 expect(normalizeOwnerOpeningReasonDump(other+dump(flat))).toBe(other+dump(nested));
});
