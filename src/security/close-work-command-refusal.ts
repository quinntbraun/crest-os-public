// Only these exact commands and SQLSTATE/marker pairs establish a refusal.
// The transaction owner must also prove rollback and preserve error identity.
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const commands=new Set(['save_fictional_period_close_work_review','save_fictional_period_close_work_review_with_owner_money','save_fictional_period_close_work_review_v157'].map(name=>'SELECT crest_commands.'+name+'('+authority+',$9::uuid,$10::uuid,$11::jsonb) AS result'));
const markers=new Set(['CLOSE_WORK_SOURCE_CONFLICT','CLOSE_WORK_REVIEW_CONFLICT']);
export function knownCloseWorkCommandRefusal(sql:string,error:unknown){
 return commands.has(sql)&&error instanceof Error&&'code' in error&&error.code==='40001'&&markers.has(error.message);
}
