const statement='SELECT crest_commands.record_direct_fictional_custody_receipt($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::text,$18::text,$19::jsonb,$20::jsonb,$21::uuid,$22::jsonb) AS result';
// Session database releases this marker only after this failed statement's rollback
// is acknowledged; an arbitrary callback error must remain an unknown outcome.
export function knownCustodyReceiptCommandRefusal(sql:string,error:unknown){
 return sql===statement&&error instanceof Error&&'code' in error&&error.code==='22023'&&error.message==='DIRECT_RECEIPT_INPUT_REQUIRED';
}
