import {test} from 'node:test';
import {exerciseCustodyIntervalInventory} from '../support/owner-custody-interval-scenario163.mjs';
test('held custody receipt HTTP saves and recovers originals with normal owner guards and rotated paused epoch',{timeout:300000},()=>exerciseCustodyIntervalInventory({httpReceipts:true}));
