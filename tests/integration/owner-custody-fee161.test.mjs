import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerCustodyFee161} from '../support/owner-custody-fee161.mjs';

test('held161 records an actual fee from selected custody with original recovery',{timeout:360000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:exerciseOwnerCustodyFee161}));
