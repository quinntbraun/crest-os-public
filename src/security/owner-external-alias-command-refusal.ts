const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const save='SELECT crest_commands.record_fictional_owner_external_alias('+auth+',$9::uuid,$10::jsonb) AS result',retire='SELECT crest_commands.retire_fictional_owner_external_alias('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text,$14::text) AS result';
const markers:Readonly<Record<string,readonly string[]>>={OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED:['22023'],OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED:['23514'],OWNER_EXTERNAL_ALIAS_CHAIN_REQUIRED:['23514'],OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED:['23514'],OWNER_EXTERNAL_ALIAS_RELEASE_REQUIRED:['23514'],OWNER_EXTERNAL_ALIAS_SOURCE_CHANGED:['40001']};
// Only exact fixed statements, codes and markers may cross after acknowledged
// rollback. History/audit failures and arbitrary callbacks remain unknown.
export function knownOwnerExternalAliasCommandRefusal(sql:string,error:unknown){return (sql===save||sql===retire)&&error instanceof Error&&'code' in error&&typeof error.code==='string'&&markers[error.message]?.includes(error.code)===true;}
