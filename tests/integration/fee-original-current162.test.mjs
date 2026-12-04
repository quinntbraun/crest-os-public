import {test} from 'node:test';
import {exerciseExternalMatchHttp159} from '../support/owner-external-match-http-scenario159.mjs';
import {exerciseOwnerFeeRuntime161} from '../support/owner-fee-runtime161.mjs';
import {exerciseCurrentFeeOriginal162} from '../support/fee-original-current162.mjs';
test('paused fee originals remain reviewable from retained references after epoch rotation',{timeout:360000},()=>exerciseExternalMatchHttp159({onlyCustodyFee161:async context=>{const result=await exerciseOwnerFeeRuntime161({...context,registeredSource:true});await exerciseCurrentFeeOriginal162({...context,directory:result.directory});return result;}}));
