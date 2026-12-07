import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('approved custody opening builds the actual source graph with qualified interval bridge', {timeout:240000},async()=>{await exerciseCustodyIntervalInventory({openingGraph:true});});
