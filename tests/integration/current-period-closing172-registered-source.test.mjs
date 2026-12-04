import {test} from 'node:test';
import {verifyRegistered172SourceAcceptance} from '../support/current-period-closing172-registered-source-acceptance.mjs';

test('registered172 real collector preserves complete CSV reimport, catalog restoration and access restrictions',{timeout:240000},async t=>{
 await verifyRegistered172SourceAcceptance(t);
});
