import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
import { parseInvoicePreparation } from '../bookkeeping/invoice-preparation-contract';
import { customerUuid } from '../customer/customer-contract';
import type { FinanceAccountContext } from './finance-context';
import { postFinance } from './finance-transport';

export async function readInvoicePreparation(
  context: FinanceAccountContext,
  jobId: string,
  signal: AbortSignal,
) {
  check(context.invoicePreparation && customerUuid(jobId));
  const { status, value } = await postFinance('invoice-preparation', { jobId }, signal, context.binding);
  check(status === 200);
  return parseInvoicePreparation(value, context.businessId, jobId);
}
