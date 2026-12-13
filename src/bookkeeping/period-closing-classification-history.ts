import 'server-only';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerInstant } from '../customer/customer-contract.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
type Obj = Record<string, unknown>;
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSING_CLASSIFICATION_HISTORY_REQUIRED');
}
function object(value: unknown): Obj {
  require(value && typeof value === 'object' && !Array.isArray(value));
  return value as Obj;
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const json = (r: Row, k: string) => object(parseRecoveryJson(text(r, k)));
const amount = (v: unknown) => {
  require(typeof v === 'string' && /^(0|-?[1-9][0-9]*)$/.test(v));
  return BigInt(v);
};
// Registered167 report reconstruction only; the complete source/domain/audit
// verifier must run first. Recorded classifications are not external tax advice.
export function verifyPeriodClosingClassificationHistory(
  capture: Pick<CurrentBusinessRows, 'businessId' | 'sources'>,
  snapshot: Obj,
  closedAt: string,
  operations: ReadonlyMap<string, Row>,
) {
  require(
    snapshot.businessId === capture.businessId &&
      customerDate(snapshot.startsOn) &&
      customerDate(snapshot.throughOn) &&
      typeof snapshot.timeZone === 'string' &&
      customerInstant(closedAt),
  );
  const through = snapshot.throughOn;
  const source = (name: string) => {
    const found = capture.sources.find((s) => s.source === name);
    require(found);
    return found.rows;
  };
  function historical(r: Row) {
    const op = operations.get(text(r, 'operation_id'));
    require(
      op &&
        op.business_id === capture.businessId &&
        op.state === 'committed' &&
        customerInstant(op.committed_at),
    );
    return op.committed_at <= closedAt;
  }
  const index = (name: string, hist = true) =>
    new Map(
      source(name)
        .filter((r) => !hist || historical(r))
        .map((r) => [text(r, 'id'), r]),
    );
  const components = object(snapshot.components);
  function fingerprint(value: Obj) {
    require(
      createHash('sha256')
        .update(
          postgresJsonb(Object.fromEntries(Object.entries(value).filter(([k]) => k !== 'sourceSha256'))),
        )
        .digest('hex') === value.sourceSha256,
    );
  }
  const revisions = source('crest.owner_external_evidence_revisions').filter(historical),
    byRoot = new Map<string, Row[]>(),
    relevant = new Set<string>();
  for (const r of revisions) {
    const id = text(r, 'envelope_id'),
      rows = byRoot.get(id) ?? [];
    rows.push(r);
    byRoot.set(id, rows);
    if (String(json(r, 'content').externalOn) <= through) relevant.add(id);
  }
  let ownershipRevisions = 0,
    ownershipBytes = 0;
  const ownershipRows = source('crest.owner_external_envelopes')
    .filter((r) => historical(r) && relevant.has(text(r, 'id')))
    .sort((a, b) => compare(text(a, 'id'), text(b, 'id')))
    .map((root) => ({
      envelopeId: text(root, 'id'),
      channelId: text(root, 'channel_id'),
      identity: { namespace: text(root, 'id_namespace'), id: text(root, 'external_id') },
      revisions: byRoot
        .get(text(root, 'id'))!
        .sort((a, b) => (BigInt(text(a, 'sequence')) < BigInt(text(b, 'sequence')) ? -1 : 1))
        .map((r) => {
          const content = json(r, 'content');
          ownershipRevisions++;
          ownershipBytes += Buffer.byteLength(postgresJsonb(content));
          return {
            id: text(r, 'id'),
            sequence: text(r, 'sequence'),
            previousRevisionId: r.previous_revision_id,
            channelVersionId: text(r, 'channel_version_id'),
            content,
          };
        }),
    }));
  require(
    ownershipRows.length === relevant.size &&
      ownershipRows.length <= 1000 &&
      ownershipRevisions <= 2000 &&
      ownershipBytes <= 768000,
  );
  const ownership = object(components.ownership);
  require(isDeepStrictEqual(ownership.rows, ownershipRows));
  fingerprint(ownership);
  const events = new Map(
      source('crest.financial_events')
        .filter((e) => {
          require(customerInstant(e.posted_at) && customerDate(e.effective_on));
          return e.posted_at <= closedAt;
        })
        .map((e) => [text(e, 'id'), e]),
    ),
    entries = new Map(
      source('crest.journal_entries')
        .filter((j) => events.has(text(j, 'event_id')))
        .map((j) => [text(j, 'id'), j]),
    );
  const versions = new Map<string, Row>();
  for (const v of source('crest.account_versions').filter(historical)) {
    const id = text(v, 'account_id'),
      prior = versions.get(id);
    if (!prior || BigInt(text(v, 'version')) > BigInt(text(prior, 'version'))) versions.set(id, v);
  }
  const suspenseAccounts = source('crest.accounts')
    .filter(
      (a) => historical(a) && ['suspense_outflow', 'unidentified_inflow'].includes(a.control_kind ?? ''),
    )
    .sort((a, b) => compare(text(a, 'id'), text(b, 'id')));
  require(suspenseAccounts.length <= 512);
  const selectedAccounts = new Set(suspenseAccounts.map((a) => text(a, 'id'))),
    linesByAccount = new Map<string, Row[]>(),
    eventFor = (l: Row) => events.get(text(entries.get(text(l, 'entry_id'))!, 'event_id'))!;
  let indexedLines = 0;
  // Scan the journal once, retaining only this bounded suspense inventory.
  // Ordinary journal growth must not multiply work by the account count.
  for (const line of source('crest.journal_lines'))
    if (
      entries.has(text(line, 'entry_id')) &&
      text(eventFor(line), 'effective_on') <= through &&
      selectedAccounts.has(line.account_id ?? '')
    ) {
      require(++indexedLines <= 2000);
      const accountId = text(line, 'account_id'),
        rows = linesByAccount.get(accountId) ?? [];
      rows.push(line);
      linesByAccount.set(accountId, rows);
    }
  let suspenseLines = 0;
  const suspenseRows = suspenseAccounts.map((a) => {
    const id = text(a, 'id'),
      v = versions.get(id);
    require(v && (v.active === 'true' || v.active === 'false'));
    const retained = (linesByAccount.get(id) ?? []).sort(
      (a, b) =>
        compare(text(eventFor(a), 'effective_on'), text(eventFor(b), 'effective_on')) ||
        compare(text(a, 'id'), text(b, 'id')),
    );
    suspenseLines += retained.length;
    return {
      accountId: id,
      code: text(a, 'code'),
      name: text(v, 'name'),
      accountType: text(a, 'account_type'),
      normalSide: text(a, 'normal_side'),
      controlKind: text(a, 'control_kind'),
      reportRole: text(a, 'report_role'),
      active: v.active === 'true',
      version: text(v, 'version'),
      netDebitCents: String(
        retained.reduce((sum, l) => sum + amount(l.debit_cents) - amount(l.credit_cents), 0n),
      ),
      lines: retained.map((l) => ({
        lineId: text(l, 'id'),
        eventId: text(eventFor(l), 'id'),
        effectiveOn: text(eventFor(l), 'effective_on'),
        debitCents: text(l, 'debit_cents'),
        creditCents: text(l, 'credit_cents'),
      })),
    };
  });
  require(suspenseRows.length <= 512 && suspenseLines <= 2000);
  const suspense = object(components.suspense);
  require(isDeepStrictEqual(suspense.rows, suspenseRows));
  fingerprint(suspense);
  if (suspense.profile === 'crest.period-close-suspense-inventory.v2') {
    require(
      suspense.typedResolutionSupported === true &&
        isDeepStrictEqual(suspense.openItems, []) &&
        suspenseRows.every((row) => row.netDebitCents === '0') &&
        object(components.balances).profile === 'crest.period-close-balance-control-inventory.v4',
    );
  }
  const calendar = new Intl.DateTimeFormat('en-US', {
      timeZone: snapshot.timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }),
    parts = Object.fromEntries(calendar.formatToParts(new Date(closedAt)).map((p) => [p.type, p.value])),
    today = parts.year + '-' + parts.month + '-' + parts.day,
    asOf = today < through ? today : through;
  require(asOf >= snapshot.startsOn);
  const profiles = index('crest.tax_profiles'),
    services = index('crest.service_versions'),
    exemptions = index('crest.invoice_exemption_evidence'),
    invoices = index('crest.invoices'),
    groups = index('crest.atomic_finance_groups');
  type Use = { profile: string; on: string; kind: 'invoice' | 'tip'; scope: boolean; exemption: boolean };
  const uses: Use[] = [];
  const sqlDifferent = (a: unknown, b: unknown) =>
    a !== null && a !== undefined && b !== null && b !== undefined && a !== b;
  for (const item of source('crest.invoice_items').filter(historical)) {
    const invoice = invoices.get(text(item, 'invoice_id'));
    require(invoice);
    if (text(invoice, 'issued_on') > asOf) continue;
    const p = profiles.get(text(item, 'tax_profile_id')),
      v = services.get(text(item, 'service_version_id'));
    require(p && v);
    const ex =
        item.exemption_evidence_id === null ? null : exemptions.get(text(item, 'exemption_evidence_id')),
      date = text(invoice, 'issued_on');
    uses.push({
      profile: text(p, 'id'),
      on: date,
      kind: 'invoice',
      scope:
        p.applicability !== 'service' || p.service_id !== v.service_id || text(p, 'effective_from') > date,
      exemption:
        p.treatment === 'exempt' &&
        (!ex ||
          sqlDifferent(ex.customer_id, invoice.customer_id) ||
          sqlDifferent(ex.draft_id, invoice.draft_id) ||
          sqlDifferent(ex.draft_revision, invoice.draft_revision) ||
          sqlDifferent(ex.outcome_id, item.outcome_id) ||
          sqlDifferent(ex.profile_id, p.id) ||
          sqlDifferent(ex.jurisdiction, p.jurisdiction) ||
          date < text(ex, 'valid_from') ||
          date > text(ex, 'valid_through')),
    });
  }
  const tipEvents = new Map<string, Row[]>();
  for (const e of events.values())
    if (typeof e.tip_realization_id === 'string') {
      const items = tipEvents.get(e.tip_realization_id) ?? [];
      items.push(e);
      tipEvents.set(e.tip_realization_id, items);
    }
  for (const tip of source('crest.tip_realizations').filter(historical)) {
    const posted = (tipEvents.get(text(tip, 'id')) ?? []).filter(
      (e) => groups.get(text(e, 'group_id'))?.operation_id === tip.operation_id,
    );
    require(posted.length > 0);
    const eligible = posted.filter((e) => text(e, 'effective_on') <= asOf);
    if (!eligible.length) continue;
    const p = profiles.get(text(tip, 'tax_profile_id'));
    require(p);
    uses.push({
      profile: text(p, 'id'),
      on: eligible.map((e) => text(e, 'effective_on')).sort()[0]!,
      kind: 'tip',
      scope: eligible.some(
        (e) =>
          p.applicability !== 'tip' ||
          p.service_id !== null ||
          p.jurisdiction !== tip.jurisdiction ||
          text(p, 'effective_from') > text(e, 'effective_on'),
      ),
      exemption: p.treatment === 'exempt',
    });
  }
  const grouped = new Map<string, Use[]>();
  for (const use of uses) {
    const items = grouped.get(use.profile) ?? [];
    items.push(use);
    grouped.set(use.profile, items);
  }
  const profileRows = [...grouped]
    .sort(([a], [b]) => compare(a, b))
    .map(([id, items]) => {
      const p = profiles.get(id)!;
      require(p.synthetic === 'true' || p.synthetic === 'false');
      const dates = items.map((u) => u.on).sort();
      return {
        id,
        version: text(p, 'version'),
        effectiveFrom: text(p, 'effective_from'),
        jurisdiction: text(p, 'jurisdiction'),
        applicability: text(p, 'applicability'),
        serviceId: p.service_id,
        treatment: text(p, 'treatment'),
        rate: text(p, 'rate'),
        synthetic: p.synthetic === 'true',
        verificationEvidence: p.verification_evidence,
        firstUseOn: dates[0],
        lastUseOn: dates.at(-1),
        invoiceItemCount: String(items.filter((u) => u.kind === 'invoice').length),
        tipCount: String(items.filter((u) => u.kind === 'tip').length),
        scopeIssueCount: String(items.filter((u) => u.scope).length),
        exemptionIssueCount: String(items.filter((u) => u.exemption).length),
      };
    });
  type Cost = {
    id: string;
    kind: 'expense' | 'supplier_bill' | 'opening_payable';
    on: string;
    tax: bigint;
    reviewed: boolean;
  };
  const costs: Cost[] = [];
  const reviewed = (treatment: unknown, tax: bigint, gross: bigint, reason: unknown) =>
    ((treatment === 'none' && tax === 0n) || (treatment === 'verified_nonrecoverable' && tax > 0n)) &&
    tax <= gross &&
    typeof reason === 'string' &&
    reason.replace(/^ +| +$/g, '').length > 0;
  for (const e of source('crest.posted_expenses').filter(historical)) {
    if (text(e, 'incurred_on') > asOf) continue;
    const tax = amount(e.purchase_tax_cents);
    costs.push({
      id: text(e, 'id'),
      kind: 'expense',
      on: text(e, 'incurred_on'),
      tax,
      reviewed: reviewed(e.purchase_tax_treatment, tax, amount(e.gross_cents), e.review_reason),
    });
  }
  const cutovers = index('crest.opening_cutovers'),
    opening = source('crest.opening_posted_components');
  for (const s of source('crest.supplier_payables').filter(historical)) {
    if (s.opening_cutover_id === null) {
      const review = json(s, 'review');
      require(customerDate(review.incurredOn));
      if (review.incurredOn > asOf) continue;
      const tax = amount(review.includedPurchaseTaxCents);
      costs.push({
        id: text(s, 'id'),
        kind: 'supplier_bill',
        on: review.incurredOn,
        tax,
        reviewed: reviewed(review.purchaseTaxTreatment, tax, amount(s.gross_cents), review.reviewReason),
      });
    } else {
      const matching = opening.filter(
        (c) =>
          c.supplier_payable_id === s.id &&
          c.cutover_id === s.opening_cutover_id &&
          c.source_item_id === s.opening_bill_id &&
          c.source_kind === 'supplier_payable',
      );
      require(matching.length > 0);
      for (const c of matching) {
        const cutover = cutovers.get(text(c, 'cutover_id'));
        require(cutover);
        if (text(cutover, 'cutover_on') > asOf) continue;
        const basis = object(json(c, 'basis').source),
          evidence = basis.taxEvidence;
        costs.push({
          id: text(s, 'id'),
          kind: 'opening_payable',
          on: text(cutover, 'cutover_on'),
          tax: 0n,
          reviewed:
            basis.taxState === 'source_recorded' &&
            !!evidence &&
            typeof evidence === 'object' &&
            !Array.isArray(evidence),
        });
      }
    }
  }
  const issues = costs
      .filter((c) => !c.reviewed)
      .sort((a, b) => compare(a.id, b.id))
      .map((c) => ({
        sourceId: c.id,
        sourceKind: c.kind,
        effectiveOn: c.on,
        code: c.kind === 'opening_payable' ? 'opening_tax_evidence_required' : 'purchase_tax_review_required',
      })),
    costBody = {
      postedExpenseCount: String(costs.filter((c) => c.kind === 'expense').length),
      supplierBillCount: String(costs.filter((c) => c.kind === 'supplier_bill').length),
      openingPayableCount: String(costs.filter((c) => c.kind === 'opening_payable').length),
      reviewedCostCount: String(costs.filter((c) => c.reviewed).length),
      purchaseTaxCents: String(costs.reduce((sum, c) => sum + c.tax, 0n)),
      issues,
    };
  require(profileRows.length <= 1000 && issues.length <= 1000);
  const tax = object(components.taxClassifications);
  require(
    tax.asOfOn === asOf &&
      isDeepStrictEqual(tax.profiles, profileRows) &&
      tax.invoiceItemCount === String(uses.filter((u) => u.kind === 'invoice').length) &&
      tax.tipCount === String(uses.filter((u) => u.kind === 'tip').length) &&
      isDeepStrictEqual(tax.costs, costBody),
  );
  fingerprint(tax);
  return Object.freeze({
    ownershipRoots: ownershipRows.length,
    ownershipRevisions,
    suspenseAccounts: suspenseRows.length,
    suspenseLines,
    taxProfiles: profileRows.length,
    classifiedInvoiceItems: uses.filter((u) => u.kind === 'invoice').length,
    classifiedTips: uses.filter((u) => u.kind === 'tip').length,
    classifiedCosts: costs.length,
    retainedTaxOwnershipAndSuspenseReconstructed: true as const,
    externalSourceCompletenessVerified: false as const,
    typedSuspenseResolutionSupported: false as const,
  });
}
