import {test} from 'node:test';
import {exerciseExternalMatchScenario159} from '../support/owner-external-match-scenario159.mjs';
test('registered159 retains exact matching through normal source export and default recovery',{timeout:240000},()=>exerciseExternalMatchScenario159({registered:true}));
