import {test} from 'node:test';
import {exerciseActualReturnHttpScenario} from '../support/owner-actual-return-http-scenario.mjs';

for(const browserEngine of ['chromium','webkit'])test('revenue and expense CSVs preserve exact protected handoff and recorded accounting in '+browserEngine,{timeout:300000},()=>exerciseActualReturnHttpScenario({schemaVersion:157,browserEngine,includePopulatedReportDetails:true}));
