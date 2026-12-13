import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageOwnerOperations177 } from '../../scripts/assemble-owner-operations177.mjs';
import { clearingJourney } from '../support/clearing-journey177.mjs';
import { exerciseIdentifiedCustomer } from '../support/identified-customer177.mjs';
import { verifyOwnerSource177 } from '../support/owner-source177.mjs';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';

test(
  'typed clearing conserves deposit portions, principal, jurisdiction tax, transfers and supplier claims',
  { timeout: 720000 },
  async () => {
    assert.equal(
      await exerciseUnclassifiedInflowReturn({
        currentInstallation: stageOwnerOperations177,
        afterDeposit: async (context) => {
          await clearingJourney(context);
          await exerciseIdentifiedCustomer(context);
          const proof = await verifyOwnerSource177({
            ...context,
            business: context.owner.business,
            exerciseNeutral: true,
          });
          assert.equal(proof.clearing.decisions, 20);
          assert.equal(proof.clearing.returns, 2);
          assert.equal(proof.clearing.identified, 14);
          assert.equal(proof.clearing.retired, 3);
          const recovered = await verifyOwnerRecovery177({
            ...context,
            business: context.owner.business,
            restore: true,
          });
          assert.deepEqual(recovered.clearing, proof.clearing);
          return true;
        },
      }),
      true,
    );
  },
);
