const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const commands=new Set(['save_fictional_close_duplicate_review','save_fictional_close_document_duplicate_review'].map(name=>'SELECT crest_commands.'+name+'('+authority+',$9::uuid,$10::uuid,$11::jsonb) AS result'));
// The transaction owner also requires this exact error identity and confirmed rollback.
export function knownDuplicateReviewRefusal(sql:string,error:unknown){return commands.has(sql)&&error instanceof Error&&'code'in error&&error.code==='40001'&&error.message==='PERIOD_CLOSE_GENERATION_CONFLICT';}
