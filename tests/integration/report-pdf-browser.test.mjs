import {test} from 'node:test';
import {exerciseActualReturnHttpScenario} from '../support/owner-actual-return-http-scenario.mjs';
test('private report PDFs preserve protected handoff, exact bytes and accounting in WebKit',{timeout:300000},()=>exerciseActualReturnHttpScenario({schemaVersion:157,browserEngine:'webkit'}));
