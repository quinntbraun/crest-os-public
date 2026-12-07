import {test} from 'node:test';
import {exerciseOwnerMoney163Release} from '../support/owner-money163-release.mjs';
test('consolidated owner-reference release preserves existing records and observes restricted catalogs',{timeout:240000},async()=>{await exerciseOwnerMoney163Release();});
