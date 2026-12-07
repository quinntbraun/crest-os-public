import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerFeeRuntime161} from '../support/owner-fee-runtime161.mjs';
test('combined161 fee permissions preserve paused original recovery and exclusive source capacity',{timeout:240000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:exerciseOwnerFeeRuntime161}));
