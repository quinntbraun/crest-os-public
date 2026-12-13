// Only fixed statement-command refusals may become definite client conflicts.
// The database owner must still acknowledge rollback and match the exact error.
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const stage='SELECT crest_commands.stage_fictional_statement_import('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::date,$15::date,$16::bigint,$17::bigint,$18::text,$19::text,$20::text,$21::jsonb) AS result';
const matching=(name:string)=>'SELECT crest_commands.'+name+'('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb,$14::text,$15::date) AS result';
const approve='SELECT crest_commands.approve_fictional_statement_reconciliation_v3('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::bigint,$16::text,$17::jsonb,$18::jsonb,$19::text) AS result';
const review='SELECT crest_commands.review_fictional_statement_reconciliation_v3('+authority+',$9::uuid,$10::bigint,$11::uuid,$12::jsonb,$13::jsonb) AS result';
type Markers=Readonly<Record<string,readonly string[]>>;
const staging:Markers={STATEMENT_IMPORT_INPUT_REQUIRED:['22023'],STATEMENT_IMPORT_DEDICATED_CHANNEL_REQUIRED:['23514'],STATEMENT_IMPORT_FILE_ALREADY_RETAINED:['23505'],STATEMENT_IMPORT_REVIEW_CHANGED:['40001']};
const draft:Markers={STATEMENT_MATCH_DRAFT_INPUT_REQUIRED:['22023'],STATEMENT_MATCH_DRAFT_SOURCE_REQUIRED:['22023','23514'],STATEMENT_MATCH_DRAFT_REVISION_CONFLICT:['40001']};
const reconciliation:Markers={STATEMENT_RECONCILIATION_PLAN_CHANGED:['40001'],STATEMENT_RECONCILIATION_GENERATION_CHANGED:['40001'],STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED:['40001'],STATEMENT_RECONCILIATION_NEEDS_REVIEW:['23514'],STATEMENT_RECONCILIATION_ALREADY_CURRENT:['23505']};
const commands=new Map<string,Markers>([[stage,staging],[matching('save_fictional_statement_match_draft'),draft],[matching('save_fictional_statement_match_draft_v2'),draft],[approve,reconciliation],[review,{STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED:['40001']}]]);
export function knownStatementCommandRefusal(sql:string,error:unknown){
 return error instanceof Error&&'code' in error&&typeof error.code==='string'&&commands.get(sql)?.[error.message]?.includes(error.code)===true;
}

