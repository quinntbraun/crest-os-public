import { ownerBusinessSourceInventory } from './owner-source-columns.ts';
// Sealed in the registered migration. Export and recovery use the exact column order.
export const reviewedBookSources = Object.freeze([
  Object.freeze({
    source: 'crest.book_adjustments',
    columns: Object.freeze(
      'id business_id event_id operation_id created_by created_at kind cents effective_on cost_line_id reverses_id schedule_sha256 item_reference review request source_sha256'.split(
        ' ',
      ),
    ),
  }),
]);

export const reviewedHistoryInventory = Object.freeze([
  ...ownerBusinessSourceInventory,
  ...reviewedBookSources,
]);
export const includesReviewedBooks=(profile:string|undefined)=>
 profile==='crest.reviewed-books-business.v1'||profile==='crest.physical-money-business.v1'||profile==='crest.settlement-close-business.v1';
export const includesOwnerRecords = (profile: string | undefined) =>
  profile === 'crest.owner-operations-business.v1' || includesReviewedBooks(profile);
