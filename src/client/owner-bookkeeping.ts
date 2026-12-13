import { postFinance as post } from './finance-transport';
import { financeContext } from './finance-context';
import { createReviewedBooksApi } from './reviewed-book-api';
import { createEarlierPaymentsApi } from './earlier-payments-api';
import { createClearingApi } from './clearing-api';
import { createUnclassifiedOutflowApi } from './unclassified-outflow-api';

export const bookkeepingClient = {
  context: financeContext,
  ...createReviewedBooksApi(post),
  ...createEarlierPaymentsApi(post),
  ...createClearingApi(post),
  ...createUnclassifiedOutflowApi(post),
};
