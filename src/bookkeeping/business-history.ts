import {legacySettlementHistory} from './legacy-history.ts';
import {settlementOrder} from './settlement-source-columns.ts';
import { physicalMoneyHistory } from './physical-money-history.ts';
import { physicalOrder } from './physical-source-columns.ts';
import { includesReviewedBooks } from './book-source-columns.ts';
import { reviewedBookHistory, bookProofOrder } from './reviewed-book-history.ts';
import { includesOwnerRecords } from './book-source-columns.ts';
import 'server-only';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { periodClosingBusinessSourceInventory } from './period-closing-source-columns.ts';
import { verifyClearingSource } from './clearing-source-integrity.ts';
import { verifyOwnerReviews } from '../reports/owner-review-history.ts';
import { retainUnclassifiedSourceContext, unclassifiedSourceContext } from './unclassified-source-context.ts';
import { verifyUnclassifiedOutflowSourceIntegrity } from './unclassified-outflow-source-integrity.ts';
import { verifyUnclassifiedClassificationSourceIntegrity } from './unclassified-classification-source-integrity.ts';
import { verifyUnclassifiedPayableSourceIntegrity } from './unclassified-payable-source-integrity.ts';
import { verifyCapitalRecognitionSourceIntegrity } from './capital-recognition-source-integrity.ts';
import { verifyUnclassifiedEventClosure } from './unclassified-event-closure.ts';
import { verifyPeriodClosingCandidateSource } from './period-closing-source.ts';

// The business package and database recovery must replay the same histories.
// The predecessor view retains a link to the original rows for closing checks.
export async function verifyBusinessHistory(
  source: CurrentBusinessRows,
  checkpoint: (stage: 'financial' | 'owner' | 'closing') => void,
) {
  const legacy = retainUnclassifiedSourceContext(source, periodClosingBusinessSourceInventory),
    complete = unclassifiedSourceContext(legacy);
  if (!complete) throw Error('BUSINESS_HISTORY_SOURCE_REQUIRED');
  checkpoint('financial');
  let reviewed, physical, settlements;
  if (includesReviewedBooks(complete.profile)) {
    const replay = reviewedBookHistory(complete.businessId),
      sources = new Map(complete.sources.map((t) => [t.source, t.rows]));
    for (const table of bookProofOrder) replay.batch(table, sources.get(table)!);
    reviewed = replay.finish();
    if (complete.profile === 'crest.physical-money-business.v1'||complete.profile==='crest.settlement-close-business.v1') {
      const register = physicalMoneyHistory(complete.businessId);
      for (const table of physicalOrder) register.batch(table, sources.get(table)!);
      physical = register.finish();
      if(complete.profile==='crest.settlement-close-business.v1'){
        const history=legacySettlementHistory(complete.businessId);
        for(const table of settlementOrder)history.batch(table,sources.get(table)!);
        settlements=history.finish();
      }
    }
  }
  const originals = verifyUnclassifiedOutflowSourceIntegrity(complete),
    classifications = verifyUnclassifiedClassificationSourceIntegrity(complete),
    payables = verifyUnclassifiedPayableSourceIntegrity(complete),
    capital = verifyCapitalRecognitionSourceIntegrity(complete);
  const eventClosure = verifyUnclassifiedEventClosure(complete);
  checkpoint('owner');
  const owner = includesOwnerRecords(source.profile)
    ? { clearing: verifyClearingSource(complete), reviews: verifyOwnerReviews(complete) }
    : {};
  checkpoint('closing');
  const closing = await verifyPeriodClosingCandidateSource({
    ...legacy,
    profile: 'crest.period-closing-business-candidate.v1',
  });

  const proof = Object.freeze({
    originals,
    classifications,
    payables,
    capital,
    eventClosure,
    closing,
    ...owner,
    ...(reviewed ? { reviewed } : {}),
    ...(physical ? { physical } : {}),
    ...(settlements ? { settlements } : {}),
    completeBackup: false as const,
  });
  return { legacy, proof };
}
