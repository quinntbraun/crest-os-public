// PostgreSQL expands BETWEEN into a nested AND on initial creation, then
// flattens that same conjunction when reparsing pg_dump DDL. Only these two
// exact definitions of this pure, non-null text check are equivalent here.
export const ownerOpeningReasonConstraint='crest.owner_capital_return_reversals.owner_capital_return_reversals_reason_check';
const nested="CHECK ((((char_length(reason) >= 1) AND (char_length(reason) <= 1000)) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
const flat="CHECK (((char_length(reason) >= 1) AND (char_length(reason) <= 1000) AND (reason = btrim(reason)) AND (reason !~ '[[:cntrl:]]'::text)))";
export function normalizeOwnerOpeningReasonDefinition(value:unknown){
 if(value!==nested&&value!==flat)throw Error('OPENING_REASON_DEFINITION_REVIEW_REQUIRED');
 return nested;
}
export function normalizeOwnerOpeningReasonDump(sql:string){
 const blocks=sql.split(/(?=^-- Name: )/m),header='-- Name: owner_capital_return_reversals; Type: TABLE; Schema: crest; Owner: crest_schema_owner';
 const indexes=blocks.flatMap((block,index)=>block.startsWith(header+'\n')?[index]:[]);
 if(indexes.length!==1)throw Error('OPENING_REASON_DEFINITION_REVIEW_REQUIRED');
 const index=indexes[0]!,block=blocks[index]!,line=/^ {4}CONSTRAINT owner_capital_return_reversals_reason_check (CHECK [^\n]+)$/gm;
 let count=0;blocks[index]=block.replace(line,(_whole,value:string)=>{count++;return '    CONSTRAINT owner_capital_return_reversals_reason_check '+normalizeOwnerOpeningReasonDefinition(value);});
 if(count!==1)throw Error('OPENING_REASON_DEFINITION_REVIEW_REQUIRED');
 return blocks.join('');
}
