import {test} from 'node:test';
import {exerciseOwnerExternalEvidenceScenario} from '../support/owner-external-evidence-scenario.mjs';
test('registered158 retains complete evidence workflows through normal instance export and default recovery',{timeout:240000},()=>exerciseOwnerExternalEvidenceScenario({registered:true}));
