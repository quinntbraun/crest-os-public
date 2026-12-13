import { includesReviewedBooks } from './book-source-columns.ts';
import { reviewedBookTemplates, bookSourceTemplates } from './reviewed-book-journal.ts';
import { includesOwnerRecords } from './book-source-columns.ts';
import { customerUuid } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';

function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_EVENT_CLOSURE_REQUIRED');
}

// Detailed family interpreters validate amounts and dimensions. This independent
// closure proves that no new event, typed root, entry or posting line is omitted.
export function verifyUnclassifiedEventClosure(capture: CurrentBusinessRows) {
  require(
    (includesOwnerRecords(capture.profile) ||
      capture.profile === 'crest.unclassified-business-candidate.v1') &&
      customerUuid(capture.businessId),
  );
  const sources = new Map(capture.sources.map((source) => [source.source, source]));
  require(sources.size === capture.sources.length);
  const rows = (name: string) => {
    const source = sources.get(name);
    require(source);
    return source.rows;
  };
  type Row = CurrentBusinessRows['sources'][number]['rows'][number];
  function index(name: string) {
    const map = new Map<string, Row>();
    for (const row of rows(name)) {
      require(customerUuid(row.id) && row.business_id === capture.businessId && !map.has(row.id));
      map.set(row.id, row);
    }
    return map;
  }
  const events = index('crest.financial_events'),
    entries = index('crest.journal_entries'),
    lines = index('crest.journal_lines'),
    roots = new Set<string>(),
    entryCounts = new Map<string, number>(),
    entryByEvent = new Map<string, string>(),
    lineCounts = new Map<string, number>();
  const reviewedLines = new Map<string, number>();
  const owner = includesOwnerRecords(capture.profile);
  let originalEvents = 0,
    resolutionEvents = 0,
    recognitionEvents = 0;
  for (const [name, templates] of [
    ['crest.unclassified_money_items', ['P33']],
    ['crest.unclassified_outflow_resolutions', ['P34']],
    ['crest.capital_recognition_events', ['P25', 'P32']],
  ] as const) {
    for (const root of index(name).values()) {
      require(customerUuid(root.event_id) && !roots.has(root.event_id));
      const event = events.get(root.event_id);
      require(
        event &&
          (name === 'crest.unclassified_money_items' && root.kind === 'inflow'
            ? owner && event.template === 'P35'
            : templates.some((template) => template === event.template)),
      );
      if (name === 'crest.unclassified_money_items') {
        require(event.unclassified_money_item_id === root.id);
        originalEvents++;
      } else {
        require(event.unclassified_money_item_id === null);
        if (name === 'crest.unclassified_outflow_resolutions') resolutionEvents++;
        else recognitionEvents++;
      }
      roots.add(root.event_id);
    }
  }
  if (owner) {
    for (const r of index('crest.unclassified_inflow_returns').values()) {
      const event = events.get(r.event_id ?? '');
      require(
        event?.template === 'P35' &&
          customerUuid(r.event_id) &&
          !roots.has(r.event_id) &&
          event.unclassified_money_item_id === r.item_id,
      );
      roots.add(r.event_id);
      resolutionEvents++;
    }
    const withdrawals = index('crest.unclassified_outflow_resolutions');
    for (const d of index('crest.clearing_decisions').values()) {
      const event = events.get(d.event_id ?? '');
      require(event && customerUuid(d.event_id));
      if (d.kind === 'outflow') {
        require(roots.has(d.event_id) && withdrawals.get(d.id!)?.event_id === d.event_id);
        continue;
      }
      require(
        !roots.has(d.event_id) &&
          event.unclassified_money_item_id === d.item_id &&
          (d.kind === 'claim'
            ? event.template === 'P16' && d.item_id === null
            : d.kind === 'inflow' && event.template === 'P35'),
      );
      roots.add(d.event_id);
      resolutionEvents++;
    }
  }
  if (includesReviewedBooks(capture.profile)) {
    for (const row of index('crest.book_adjustments').values()) {
      require(customerUuid(row.event_id) && !roots.has(row.event_id));
      const event = events.get(row.event_id);
      require(
        event &&
          event.template &&
          bookSourceTemplates.includes(event.template) &&
          typeof row.review === 'string',
      );
      const plan = JSON.parse(row.review);
      require(
        event.template === plan.template &&
          Array.isArray(plan.lines) &&
          plan.lines.length >= 2 &&
          plan.lines.length <= 42,
      );
      roots.add(row.event_id);
      reviewedLines.set(row.event_id, plan.lines.length);
    }
  }
  for (const event of events.values())
    if (['P33', 'P34', 'P25', 'P32', 'P35', 'P16', ...reviewedBookTemplates].includes(event.template ?? ''))
      require(roots.has(event.id!));
  for (const entry of entries.values()) {
    require(customerUuid(entry.event_id) && events.has(entry.event_id));
    entryCounts.set(entry.event_id, (entryCounts.get(entry.event_id) ?? 0) + 1);
    entryByEvent.set(entry.event_id, entry.id!);
  }
  for (const line of lines.values()) {
    require(customerUuid(line.entry_id) && entries.has(line.entry_id));
    lineCounts.set(line.entry_id, (lineCounts.get(line.entry_id) ?? 0) + 1);
  }
  let postingLines = 0;
  for (const eventId of roots) {
    require(entryCounts.get(eventId) === 1);
    const entry = entryByEvent.get(eventId);
    const expected = reviewedLines.get(eventId) ?? 2;
    require(entry && lineCounts.get(entry) === expected);
    postingLines += expected;
  }
  return Object.freeze({
    ...(reviewedLines.size ? { reviewedEvents: reviewedLines.size } : {}),
    originalEvents,
    resolutionEvents,
    recognitionEvents,
    events: roots.size,
    lines: postingLines,
    sourceAuthorityVerified: false as const,
    completeBackup: false as const,
  });
}
