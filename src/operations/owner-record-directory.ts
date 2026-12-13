import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { ownerProfile, preferences, validBusinessVersion } from './owner-preferences-contract.ts';
import { relationships, type RelationshipQuery } from './relationship-contract.ts';
import { liveBoard, type LiveCursor } from './live-field.ts';
import { travelPage, travelSnapshot, type TravelQuery } from './quote-travel-contract.ts';
import { outreachPage, type OutreachQuery } from './outreach-contract.ts';
import { photoAttention } from './service-photo-contract.ts';
import { randomUUID } from 'node:crypto';
import { sessionCredentialHash } from '../security/session-credential.ts';
import { createSessionLifecycle } from '../security/session-lifecycle.ts';
import { custodyPhotoDispatcherDatabase, sessionDatabase } from '../security/session-database.ts';
import type { SessionDatabaseConfiguration } from '../security/session-database.ts';
import { productionCapability } from '../security/production-capabilities.ts';
import type { ProductionCapabilityConfiguration } from '../security/production-capabilities.ts';
import { check, exact, hash, instant, integer, oneOf, uuid } from './field-values.ts';
import { devicePage, deviceReceipt, type DeviceReduction } from './owner-device-contract.ts';
import { decision, fieldReceipt } from './owner-record-contract.ts';
import type { Command, Operation } from './owner-record-contract.ts';
import { mediaTypes, maxPhotoBytes, maxPreviewBytes, photoAlbum } from './service-photo-contract.ts';
import type { AlbumRequest } from './service-photo-contract.ts';

const auth = '$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const sql = {
  relationships: `SELECT crest_commands.read_relationships180(${auth},$9::text,$10::uuid,$11::text,$12::timestamptz,$13::uuid) AS result`,
  live: `SELECT crest_commands.read_owner_live180(${auth},$9::integer,$10::timestamptz,$11::uuid) AS result`,
  travel: `SELECT crest_commands.read_quote_travel180(${auth},$9::uuid,$10::integer) AS result`,
  outreach: `SELECT crest_commands.read_outreach180(${auth},$9::text,$10::uuid,$11::uuid) AS result`,
  preferences: `SELECT crest_commands.read_owner_preferences180(${auth},$9::integer) AS result`,
  devices: `SELECT crest_commands.read_owner_devices180(${auth},$9::text) AS result`,
  reduce: `SELECT crest_commands.reduce_owner_devices180(${auth},$9::uuid,$10::uuid,$11::text,$12::text) AS result`,
  photos: `SELECT crest_commands.read_service_photos180(${auth},$9::jsonb) AS result`,
  attention: `SELECT crest_commands.service_photo_attention180(${auth},$9::uuid) AS result`,
  access: `SELECT crest_commands.service_photo_access180(${auth},$9::uuid,$10::uuid,$11::boolean) AS result`,
  save: `SELECT crest_commands.save_owner_record180(${auth},$9::uuid,$10::uuid,$11::text,$12::jsonb) AS result`,
  attest: `SELECT crest_commands.attest_service_photo180(${auth},$9::uuid,$10::uuid,$11::jsonb) AS result`,
};
type Provider = Parameters<typeof createSessionLifecycle>[1];
type Tokens = Parameters<typeof createSessionLifecycle>[2];
type Config = SessionDatabaseConfiguration & ProductionCapabilityConfiguration & { businessId: string };
type Access = Readonly<{ credential: string; signal: AbortSignal }>;
type PhotoKey = Readonly<{ epoch: string; photoId: string }>;

function authorized(
  config: Config,
  provider: Provider,
  tokens: Tokens,
  db: ReturnType<typeof sessionDatabase>,
) {
  const { businessId } = config;
  check(uuid(businessId));
  const lifecycle = createSessionLifecycle(config, provider, tokens);
  return async (key: Access, task: keyof typeof sql, ...values: unknown[]) => {
    const signal = AbortSignal.any([key.signal, AbortSignal.timeout(35000)]),
      digest = sessionCredentialHash(key.credential);
    try {
      const verified = await lifecycle.verify(key.credential, signal, 'background', false);
      const { sessionId, actorId, provider: identity } = verified;
      signal.throwIfAborted();
      const parameters = [
        digest,
        sessionId,
        actorId,
        identity.issuer,
        identity.subject,
        identity.sessionId,
        new Date(identity.expiresAt),
        businessId,
        ...values,
      ];
      const data =
        task === 'relationships' ||
        task === 'live' ||
        task === 'travel' ||
        task === 'outreach' ||
        task === 'preferences' ||
        task === 'devices' ||
        task === 'photos' ||
        task === 'attention'
          ? await db(sql[task], parameters, signal)
          : await db.commandTransaction((query) => query(sql[task], parameters), signal);
      signal.throwIfAborted();
      return { data, actorId, businessId };
    } finally {
      digest.fill(0);
    }
  };
}
type Query = ReturnType<typeof authorized>;
type Reply = Awaited<ReturnType<Query>>;

function committed({ data, businessId, actorId }: Reply, operation: Operation) {
  check(exact(data, ['state', 'receipt']) && data.state === 'committed');
  return fieldReceipt(data.receipt,businessId,actorId,operation);
}

function accessPhoto(query: Query) {
  return async (key: Access, { epoch, photoId }: PhotoKey, upload: boolean) => {
    check(uuid(epoch) && uuid(photoId));
    const { data: v, businessId } = await query(key, 'access', epoch, photoId, upload);
    check(
      exact(v, [
        'businessId',
        'photoId',
        'revision',
        'state',
        'dispatchId',
        'contentType',
        'byteSize',
        'sha256',
        'previewSha256',
        'previewBytes',
        'epoch',
        'seconds',
      ]) &&
        v.businessId === businessId &&
        v.photoId === photoId &&
        v.epoch === epoch &&
        integer(v.revision) &&
        uuid(v.dispatchId) &&
        oneOf(v.contentType, mediaTypes) &&
        integer(v.byteSize, maxPhotoBytes) &&
        hash(v.sha256),
    );
    const common = {
      businessId,
      photoId,
      epoch,
      revision: v.revision,
      dispatchId: v.dispatchId,
      contentType: v.contentType,
      byteSize: v.byteSize,
      sha256: v.sha256,
    };
    if (upload) {
      check(
        v.revision === 1 &&
          v.state === 'pending' &&
          v.previewSha256 === null &&
          v.previewBytes === null &&
          integer(v.seconds, 600),
      );
      return { ...common, state: v.state, seconds: v.seconds } as const;
    }
    check(
      v.revision >= 2 &&
        v.state === 'available' &&
        hash(v.previewSha256) &&
        integer(v.previewBytes, maxPreviewBytes) &&
        v.seconds === null,
    );
    return {
      ...common,
      state: v.state,
      previewSha256: v.previewSha256,
      previewBytes: v.previewBytes,
    } as const;
  };
}

export function createOwnerRecordDirectory(config: Config, provider: Provider, tokens: Tokens) {
  check(
    config.environment === 'test' ||
      (productionCapability(config, 'customerProfiles') && productionCapability(config, 'leadConversions')),
  );
  const query = authorized(config, provider, tokens, sessionDatabase(config));
  return Object.freeze({
    async live(key: Access, after: LiveCursor | null) {
      const { data, businessId } = await query(
        key,
        'live',
        after?.priority ?? null,
        after?.started ?? null,
        after?.id ?? null,
      );
      return liveBoard(data, businessId, after);
    },
    async relationships(key: Access, request: RelationshipQuery) {
      const before = request.before;
      const { data, businessId } = await query(
        key,
        'relationships',
        request.kind,
        request.target,
        request.section,
        before?.at ?? null,
        before?.id ?? null,
      );
      check(data && typeof data === 'object');
      relationships(data, businessId, request);
      return data;
    },
    async travel(key: Access, request: TravelQuery) {
      const { data, businessId } = await query(key, 'travel', request.revisionId, request.revision);
      return travelPage(data, businessId, request);
    },
    async outreach(key: Access, request: OutreachQuery) {
      const { data, businessId } = await query(key, 'outreach', request.scope, request.target, request.after);
      return outreachPage(data, businessId, request);
    },
    async preferences(key: Access, revision: number | null) {
      const { data, businessId } = await query(key, 'preferences', revision);
      return ownerProfile(data, businessId, revision);
    },
    async devices(key: Access, after: string | null) {
      const { data, businessId } = await query(key, 'devices', after);
      return devicePage(data, businessId, after);
    },
    async reduce(key: Access, request: DeviceReduction) {
      const { epoch, operationId, selection, reference } = request;
      const { data, businessId } = await query(key, 'reduce', epoch, operationId, selection, reference);
      return deviceReceipt(data, businessId, request);
    },
    async photos(key: Access, request: AlbumRequest) {
      const { data, businessId } = await query(key, 'photos', request);
      return photoAlbum(data, request, businessId);
    },
    async attention(key: Access, jobId: string | null) {
      const { data, businessId } = await query(key, 'attention', jobId);
      return photoAttention(data, businessId, jobId);
    },
    access: accessPhoto(query),
    async save(key: Access, command: Command) {
      const { operationId, epoch } = command;
      const reply = await query(key, 'save', epoch, operationId, command.topic, command.body);
      if (exact(reply.data, ['state', 'reason'])) return decision(reply.data, command);
      const { topic, recordedAt, auditEventId, result: r } = committed(reply, command);
      const confirmation = { state: 'committed', topic, operationId, epoch, recordedAt, auditEventId };
      if (topic === 'preferences') {
        check(exact(r, ['action', 'id', 'revision', 'snapshot']) && integer(r.revision));
        const s = r.snapshot;
        check(
          exact(s, [
            'business_id',
            'revision',
            'previous_revision',
            'business_version',
            'legal_name',
            'timezone',
            'preferences',
            'reason',
            'effective_at',
            'operation_id',
            'created_by',
          ]) &&
            s.business_id === reply.businessId &&
            s.created_by === reply.actorId &&
            s.operation_id === operationId &&
            s.revision === r.revision &&
            s.previous_revision === (r.revision === 1 ? null : r.revision - 1) &&
            instant(s.effective_at) &&
            validBusinessVersion(s.business_version),
        );
        if (command.topic === 'preferences')
          check(
            command.body.timezone === s.timezone &&
              command.body.reason === s.reason &&
              isDeepStrictEqual(command.body.preferences, preferences(s.preferences)),
          );
        return decision({ ...confirmation, id: r.id, revision: r.revision, action: r.action }, command);
      }
      if (topic === 'travel') {
        check(exact(r, ['action', 'id', 'revision', 'snapshot']));
        const saved = travelSnapshot(r.snapshot, reply.businessId);
        check(
          saved.actorId === reply.actorId &&
            saved.operationId === operationId &&
            saved.revision === r.revision &&
            saved.choice.revisionId === r.id,
        );
        if (command.topic === 'travel') check(isDeepStrictEqual(saved.choice, command.body));
        return decision({ ...confirmation, id: r.id, revision: r.revision, action: r.action }, command);
      }
      if (topic === 'outreach') {
        check(
          exact(r, ['action', 'id', 'revision', 'jobId', 'snapshot']) &&
            uuid(r.jobId) &&
            (command.topic === 'retire' || (command.topic === 'outreach' && command.body.jobId === r.jobId)),
        );
        return decision({ ...confirmation, id: r.id, revision: r.revision, action: r.action }, command);
      }
      if (topic === 'retire') {
        check(exact(r, ['action']));
        return decision({ ...confirmation, id: null, revision: null, action: r.action }, command);
      }
      check(
        topic === 'photo' &&
          exact(r, ['photoId', 'revision', 'action', 'version', 'reservation', 'original']),
      );
      return decision({ ...confirmation, id: r.photoId, revision: r.revision, action: r.action }, command);
    },
    async recordDownload(
      key: Access,
      {
        epoch,
        photoId,
        revision,
        sha256,
        byteSize,
      }: PhotoKey & { revision: number; sha256: string; byteSize: number },
    ) {
      const operationId = randomUUID();
      const reply = await query(key, 'save', epoch, operationId, 'photo', {
        action: 'access',
        photoId,
        revision,
        detail: { sha256, byteSize },
        reason: null,
      });
      const { topic, result: r } = committed(reply, { epoch, operationId });
      check(
        topic === 'photo' &&
          exact(r, ['action', 'photoId', 'revision', 'original']) &&
          r.action === 'access' &&
          r.photoId === photoId &&
          r.revision === revision &&
          exact(r.original, ['sha256', 'byteSize']) &&
          r.original.sha256 === sha256 &&
          r.original.byteSize === byteSize,
      );
    },
  });
}

// Neither this login nor the publication method is exposed by the web directory.
export function createPhotoAttestationDirectory(
  config: Config,
  provider: Provider,
  tokens: Tokens,
  worker: SessionDatabaseConfiguration,
) {
  check(
    config.environment === worker.environment &&
      (config.environment === 'test' || productionCapability(config, 'dropoffPhotos')),
  );
  const web = new URL(config.connectionString),
    isolated = new URL(worker.connectionString);
  check(
    web.host === isolated.host &&
      web.pathname === isolated.pathname &&
      decodeURIComponent(web.username) !== decodeURIComponent(isolated.username),
  );
  const query = authorized(
      config,
      provider,
      tokens,
      custodyPhotoDispatcherDatabase({ ...config, ...worker }),
    ),
    access = accessPhoto(query);
  return Object.freeze({
    async pending(key: Access, subject: PhotoKey) {
      const reservation = await access(key, subject, true);
      check(reservation.state === 'pending');
      return reservation;
    },
    async attest(
      key: Access,
      { photoId, epoch, dispatchId }: PhotoKey & { dispatchId: string },
      outcome: { action: 'publish'; metadata: object } | { action: 'fail' | 'quarantine' },
    ) {
      const { action } = outcome;
      const detail = action === 'publish' ? { dispatchId, metadata: outcome.metadata } : { dispatchId };
      const reason = action === 'publish' ? null : action === 'fail' ? 'upload_mismatch' : 'unsafe_content';
      const reply = await query(key, 'attest', epoch, dispatchId, {
        action,
        detail,
        photoId,
        revision: 1,
        reason,
      });
      const { topic, result: r } = committed(reply, { epoch, operationId: dispatchId });
      check(
        topic === 'photo_worker' &&
          exact(r, ['photoId', 'revision', 'action', 'version', 'reservation', 'original']) &&
          r.photoId === photoId &&
          r.action === action &&
          r.revision === 2,
      );
    },
  });
}
