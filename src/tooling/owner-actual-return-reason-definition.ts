import {normalizeOwnerOpeningReasonDefinition} from './owner-opening-reason-definition.ts';
export const ownerActualReturnReasonConstraint='crest.owner_actual_capital_returns.owner_actual_capital_returns_reason_check';
// This new immutable source uses exactly the same nonnull reason predicate as
// the earlier source. Accept only its two observed PostgreSQL17 presentations.
export function normalizeOwnerActualReturnReasonDefinition(value:unknown){
 try{return normalizeOwnerOpeningReasonDefinition(value);}catch{throw Error('ACTUAL_RETURN_REASON_DEFINITION_REVIEW_REQUIRED');}
}
export function normalizeOwnerActualReturnReasonDump(sql:string){
 const blocks=sql.split(/(?=^-- Name: )/m),header='-- Name: owner_actual_capital_returns; Type: TABLE; Schema: crest; Owner: crest_schema_owner',indexes=blocks.flatMap((block,index)=>block.startsWith(header+'\n')?[index]:[]);
 if(indexes.length!==1)throw Error('ACTUAL_RETURN_REASON_DEFINITION_REVIEW_REQUIRED');
 const index=indexes[0]!,line=/^ {4}CONSTRAINT owner_actual_capital_returns_reason_check (CHECK [^\n]+)$/gm;let count=0;
 blocks[index]=blocks[index]!.replace(line,(_whole,value:string)=>{count++;return '    CONSTRAINT owner_actual_capital_returns_reason_check '+normalizeOwnerActualReturnReasonDefinition(value);});
 if(count!==1)throw Error('ACTUAL_RETURN_REASON_DEFINITION_REVIEW_REQUIRED');return blocks.join('');
}
