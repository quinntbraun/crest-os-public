import { postFinance as post } from './finance-transport';
import { financeContext, type FinanceAccountContext } from './finance-context';
import {
  registerQuery,
  parsePhysicalRegister,
  type RegisterQuery,
} from '../bookkeeping/physical-money-register';
import { customerUuid } from '../customer/customer-contract';
import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
import type { Proof } from './authentication';

export const checkRegisterClient = {
  context: financeContext,
  async checkRegister(
    context: FinanceAccountContext,
    query: RegisterQuery,
    signal: AbortSignal,
    proof?: Proof,
  ) {
    check(context.physicalMoney && context.writeState === 'ready' && customerUuid(context.recoveryEpoch));
    const payload = registerQuery(query);
    const { status, value } = await post(
      'physical-money-read',
      { reviewEpoch: context.recoveryEpoch, payload },
      signal,
      context.binding,
      proof,
    );
    check(status === 200);
    return parsePhysicalRegister(value, context.businessId, context.recoveryEpoch, payload);
  },
};
