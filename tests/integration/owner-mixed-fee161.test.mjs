import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerMixedFee161} from '../support/owner-mixed-fee161.mjs';
test('held161 posts personal and mixed fees with explicit funding and original recovery',{timeout:360000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:exerciseOwnerMixedFee161}));
