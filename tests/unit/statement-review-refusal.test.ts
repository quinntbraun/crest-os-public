import {it,expect} from 'vitest';
import {knownStatementCommandRefusal} from '../../src/security/statement-command-refusal';

const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const review='SELECT crest_commands.review_fictional_statement_reconciliation_v3('+authority+',$9::uuid,$10::bigint,$11::uuid,$12::jsonb,$13::jsonb) AS result';
const stale=()=>Object.assign(Error('STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED'),{code:'40001'});

it('recognizes the known stale-draft refusal from the actual review statement',()=>{
 expect(knownStatementCommandRefusal(review,stale())).toBe(true);
});

it('keeps different SQL, codes and untrusted error-shaped values private',()=>{
 expect(knownStatementCommandRefusal(review+'; SELECT 1',stale())).toBe(false);
 expect(knownStatementCommandRefusal(review,Object.assign(stale(),{code:'XX000'}))).toBe(false);
 expect(knownStatementCommandRefusal(review,{message:stale().message,code:'40001'})).toBe(false);
 expect(knownStatementCommandRefusal(review,Error('STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED'))).toBe(false);
});

it('does not broaden review errors to unrelated approval or integrity failures',()=>{
 for(const message of ['STATEMENT_RECONCILIATION_PLAN_CHANGED','STATEMENT_RECONCILIATION_GENERATION_CHANGED','PRIVATE_DATABASE_DETAIL']){
  expect(knownStatementCommandRefusal(review,Object.assign(Error(message),{code:'40001'}))).toBe(false);
 }
});
