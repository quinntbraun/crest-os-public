import {test} from 'node:test';
import {verifyRegistered172SourceAcceptance} from '../support/current-period-closing172-registered-source-acceptance.mjs';

test('exact closing-export173 candidate retains complete restricted source exports and restore comparisons',{timeout:240000},async t=>{
 await verifyRegistered172SourceAcceptance(t,{candidate173:true});
});

test('normal registered closing-export173 retains every restricted source and restore assertion',{timeout:240000},async t=>{await verifyRegistered172SourceAcceptance(t,{current173:true});});
