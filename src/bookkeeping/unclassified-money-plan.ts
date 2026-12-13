import { moneyEvidenceContext } from './money-evidence-context.ts';
// ACCOUNTING P33/P35 and section24.4. Pure review preparation only; the retained
// command enforces both evidence keys against all economic families.
import { createHash } from 'node:crypto';
import { parseUnclassifiedMoneyRequest } from './unclassified-money-contract.ts';
import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { parseMoneyChannel } from './finance-money-channel-contract.ts';
import { parseFinanceMappingAt } from './finance-mapping-contract.ts';
import { parseInvoiceSetupPeriod } from './invoice-setup-contract.ts';
import { parseOwnerExternalEvidenceIdentity } from './owner-external-evidence-contract.ts';
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_MONEY_REVIEW_REQUIRED');
}
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function prepareUnclassifiedMoney(value: unknown, context: unknown) {
  require(
    moneyEvidenceContext(context) &&
      customerUuid(context.businessId) &&
      customerUuid(context.recoveryEpoch) &&
      customerUuid(context.ownerActorId) &&
      hash(context.sourceSha256),
  );
  const input = parseUnclassifiedMoneyRequest(value, context.businessId, context.ownerActorId),
    reference = input.reference;
  require(
    context.businessId === input.businessId &&
      context.recoveryEpoch === reference.recoveryEpoch &&
      customerUuid(context.ownerActorId) &&
      customerDate(context.businessOn) &&
      input.actualOn <= context.businessOn &&
      context.sourceSha256 === input.sourceSha256,
  );
  const period = parseInvoiceSetupPeriod(context.period, 'current');
  require(
    period.state === 'open' &&
      typeof period.generation === 'string' &&
      BigInt(period.generation) % 2n === 0n &&
      period.startsOn <= input.actualOn &&
      input.actualOn <= period.throughOn,
  );
  require(
    exact(context.channel, ['versionId', 'effectiveUntil', 'channel']) &&
      customerUuid(context.channel.versionId) &&
      (context.channel.effectiveUntil === null ||
        (customerDate(context.channel.effectiveUntil) && input.actualOn < context.channel.effectiveUntil)),
  );
  const channel = parseMoneyChannel(context.channel.channel, input.businessId);
  require(
    channel.active &&
      channel.effectiveFrom <= input.actualOn &&
      channel.ownershipScope === 'dedicated_business' &&
      (channel.kind === 'bank' || channel.kind === 'wallet'),
  );
  require(
    exact(input.channel, ['channelId', 'version']) &&
      input.channel.channelId === channel.channelId &&
      input.channel.version === channel.version,
  );
  const purpose = input.kind === 'outflow' ? 'suspense_outflow' : 'unidentified_inflow',
    mapping = parseFinanceMappingAt(context.clearingMapping, purpose, input.actualOn);
  require(
    mapping &&
      mapping.accountCode === (input.kind === 'outflow' ? '1190' : '2390') &&
      mapping.accountType === (input.kind === 'outflow' ? 'asset' : 'liability') &&
      mapping.normalSide === (input.kind === 'outflow' ? 'debit' : 'credit') &&
      mapping.controlKind === purpose &&
      mapping.currency === 'USD' &&
      mapping.accountId !== channel.accountId,
  );
  const signedCents = input.externalEvidence.signedCents,
    identity = input.externalEvidence.identity,
    proof = input.externalEvidence.evidence;
  const identityKey = (
    provider: string,
    account: string,
    entry: ReturnType<typeof parseOwnerExternalEvidenceIdentity>,
  ) => JSON.stringify([input.businessId, provider, account, entry.namespace, entry.id]);
  require(
    typeof channel.providerNamespace === 'string' &&
      Array.isArray(context.externalEvidence) &&
      context.externalEvidence.length <= 10000,
  );
  const identities = new Set<string>(),
    envelopes = new Set<string>();
  // Legacy reviews include every economic family. New reviews require the shared index check in the transaction.
  for (const entry of context.externalEvidence) {
    require(
      exact(entry, ['businessId', 'providerNamespace', 'accountId', 'envelopeId', 'identity']) &&
        entry.businessId === input.businessId &&
        typeof entry.providerNamespace === 'string' &&
        /^[a-z][a-z0-9_-]{0,63}$/.test(entry.providerNamespace) &&
        customerUuid(entry.accountId) &&
        customerUuid(entry.envelopeId),
    );
    const key = identityKey(
      entry.providerNamespace,
      entry.accountId,
      parseOwnerExternalEvidenceIdentity(entry.identity),
    );
    require(!identities.has(key) && !envelopes.has(entry.envelopeId));
    identities.add(key);
    envelopes.add(entry.envelopeId);
  }
  require(
    !identities.has(identityKey(channel.providerNamespace, channel.accountId, identity)) &&
      !envelopes.has(input.externalEvidence.envelopeId),
  );
  const approval = input.approval,
    resolutionTask = input.resolutionTask;
  const outflow = input.kind === 'outflow',
    body = Object.freeze({
      profile: 'crest.unclassified-money-plan.v1' as const,
      businessId: input.businessId,
      reference,
      kind: input.kind,
      template: outflow ? ('P33' as const) : ('P35' as const),
      actualOn: input.actualOn,
      currency: 'USD' as const,
      cents: input.cents,
      sourceSha256: input.sourceSha256,
      period: Object.freeze({ ...period }),
      channel: Object.freeze({
        versionId: context.channel.versionId,
        effectiveUntil: context.channel.effectiveUntil,
        channel,
      }),
      clearingMapping: Object.freeze({ ...mapping }),
      externalEvidence: Object.freeze({
        envelopeId: input.externalEvidence.envelopeId,
        providerNamespace: channel.providerNamespace,
        accountId: channel.accountId,
        identity,
        rawReference: input.externalEvidence.rawReference,
        normalizationRule: 'exact_case_v1' as const,
        confirmedOn: input.actualOn,
        signedCents,
        providerStatus: 'confirmed' as const,
        evidence: proof,
      }),
      approval,
      resolutionTask,
      reason: input.reason,
      journal: Object.freeze([
        Object.freeze({
          accountId: mapping.accountId!,
          role: purpose,
          debitCents: outflow ? input.cents : '0',
          creditCents: outflow ? '0' : input.cents,
        }),
        Object.freeze({
          accountId: channel.accountId,
          role: 'actual_money' as const,
          debitCents: outflow ? '0' : input.cents,
          creditCents: outflow ? input.cents : '0',
        }),
      ]),
      moneyMovements: Object.freeze([Object.freeze({ accountId: channel.accountId, signedCents })]),
      fundingOrigin: outflow
        ? null
        : Object.freeze({
            originId: reference.fundingOriginId,
            kind: 'unidentified_inflow' as const,
            rootCents: input.cents,
            heldCents: input.cents,
          }),
      classificationResolved: false as const,
      cleanCloseEligible: false as const,
      postingAuthorized: false as const,
      completeBooks: false as const,
    });
  return Object.freeze({
    ...body,
    planSha256: createHash('sha256').update(JSON.stringify(body)).digest('hex'),
  });
}
