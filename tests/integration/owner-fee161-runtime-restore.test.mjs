import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerMixedFee161} from '../support/owner-mixed-fee161.mjs';
test('combined161 intended permissions preserve full fee journeys and encrypted recovery',{timeout:360000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:context=>exerciseOwnerMixedFee161({...context,runtimeCandidate:true})}));
