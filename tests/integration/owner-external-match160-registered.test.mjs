import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';

test('registered160 preserves159 history and supports correction-aware downloads and default recovery',{timeout:300000},()=>exerciseExternalMatchHttp159({registeredCorrection160:true}));
