import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('original-bound owner alias link and release preserve evidence, audit and financial capacity',{timeout:240000},async()=>{await exerciseCustodyIntervalInventory({aliases:true});});
