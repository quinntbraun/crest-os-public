import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
import { parseActivityRequest, parseActivityReport } from '../reports/owner-activity';
import type { ActivityRequest } from '../reports/owner-activity';
import {
  parseReportDownloadMetadata,
  parseReportDownloadAccess,
} from '../bookkeeping/report-download-contract';
import type { Proof } from './authentication';
import { postFinance as post } from './finance-transport';
import { financeContext } from './finance-context';
import type { FinanceAccountContext } from './finance-context';

export type { FinanceAccountContext } from './finance-context';

export const financeReports = {
  context: financeContext,
  async readOwnerActivity(
    context: FinanceAccountContext,
    filter: ActivityRequest | 'today',
    signal: AbortSignal,
    bulk = false,
    proof?: Proof,
  ) {
    check(
      context.ownerActivity &&
        (!bulk || (context.reportPdfDownloads && filter !== 'today' && filter.metric !== null)),
    );
    const { status, value } =
      filter === 'today'
        ? await post('owner-today', {}, signal, context.binding, proof)
        : await post(
            bulk ? 'owner-batch' : 'owner-activity',
            parseActivityRequest(filter),
            signal,
            context.binding,
            proof,
          );
    check(status === 200 || status === 409);
    return parseActivityReport(value, context.businessId, filter, bulk);
  },
  async authorizeReportPdfDownload(
    context: FinanceAccountContext,
    input: unknown,
    signal: AbortSignal,
    proof?: Proof,
  ) {
    const metadata = parseReportDownloadMetadata(input);
    check(metadata.businessId === context.businessId);
    const { status, value } = await post(
      'report-download-access',
      { metadata },
      signal,
      context.binding,
      proof,
    );
    check(status === 200);
    return parseReportDownloadAccess(value, metadata);
  },
};
