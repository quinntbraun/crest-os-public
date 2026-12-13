import 'server-only';
import { businessEditBinding } from '../security/business-edit-binding.ts';
import { createHash } from 'node:crypto';
import { readBrowserCookies } from '../security/browser-http.ts';
import { privateJsonResponse, readNestedJsonBody } from '../security/private-http.ts';
import {
  createConditionPhotoCsrfVerifier,
  createSessionCsrfVerifier,
} from '../security/session-request-guard.ts';
import { createSessionRequestAdmission } from '../security/session-request-admission.ts';
import { createTrustedTransport } from '../security/trusted-transport.ts';
import type { IngressConfiguration, transportFromIncomingMessage } from '../security/trusted-transport.ts';
import { productionCapability } from '../security/production-capabilities.ts';
import { allowFileBody } from '../files/upload-deadlines.ts';
import { boundedFileStream } from '../files/bounded-file-stream.ts';
import { createOwnerRecordDirectory } from './owner-record-directory.ts';
import { changeKeys, fieldCommand, ownerRecordPrefix } from './owner-record-contract.ts';
import { liveAfter } from './live-field.ts';
import { relationshipKeys, relationshipQuery } from './relationship-contract.ts';
import { travelQuery, travelQueryKeys } from './quote-travel-contract.ts';
import { outreachQuery, outreachQueryFields } from './outreach-contract.ts';
import { albumRequest, photoFileName } from './service-photo-contract.ts';
import { deviceReduction, reductionFields } from './owner-device-contract.ts';
import { check, hash, integer, uuid } from './field-values.ts';
import { photoKeys } from './photo-intake.ts';
import type { DropoffPhotoRuntime } from './dropoff-photo-http.ts';

type Directory = ReturnType<typeof createOwnerRecordDirectory>;
type RequestAccess = Parameters<Directory['access']>[0];
type Config = Parameters<typeof createOwnerRecordDirectory>[0] & {
  origin: string;
  ingress: IngressConfiguration;
};
type PhotoKey = Readonly<{ photoId: string; epoch: string }>;
const routes = {
  save: changeKeys,
  live: ['after'],
  relationships: relationshipKeys,
  travel: travelQueryKeys,
  outreach: outreachQueryFields,
  preferences: ['revision'],
  devices: ['after'],
  reduce: reductionFields,
  photos: ['scope', 'target', 'after'],
  verify: ['photoId', 'epoch'],
  file: ['photoId', 'epoch', 'revision', 'variant'],
  upload: [],
  attention: ['jobId'],
} as const;
export const ownerRecordFailure = (status = 400) =>
  privateJsonResponse({ error: 'OWNER_RECORD_REQUEST_FAILED' }, status);

async function relay(
  request: Request,
  bounded: Request,
  key: RequestAccess,
  scope: PhotoKey,
  directory: Directory,
  runtime: DropoffPhotoRuntime,
) {
  const lease = await directory.access(key, scope, true);
  check(
    lease.state === 'pending' &&
      bounded.body &&
      bounded.headers.get('content-type') === lease.contentType &&
      bounded.headers.get('content-length') === String(lease.byteSize) &&
      !bounded.headers.has('transfer-encoding'),
  );
  const { stagingKey } = photoKeys(lease, { dispatch_id: lease.dispatchId });
  const permit = (
    await runtime.objects.issueReservedStagingUpload(stagingKey, lease.contentType, lease.seconds, key.signal)
  ).forUpload();
  const target = new URL(permit.url);
  check(
    target.origin === runtime.stagingOrigin &&
      !target.username &&
      !target.password &&
      !target.hash &&
      target.pathname.endsWith('/' + stagingKey) &&
      target.searchParams.has('X-Amz-Signature') &&
      permit.headers['content-type'] === lease.contentType,
  );
  allowFileBody(request);
  const response = await fetch(target, {
    method: 'PUT',
    headers: { ...permit.headers, 'content-length': String(lease.byteSize) },
    body: boundedFileStream(bounded.body, lease.byteSize, key.signal),
    duplex: 'half',
    signal: key.signal,
    cache: 'no-store',
    redirect: 'error',
  } as RequestInit);
  void response.body?.cancel().catch(() => undefined);
  check(response.ok && !key.signal.aborted);
  return privateJsonResponse({ state: 'uploaded', photoId: lease.photoId });
}

async function file(
  key: RequestAccess,
  scope: PhotoKey,
  revision: number,
  preview: boolean,
  directory: Directory,
  runtime: DropoffPhotoRuntime,
) {
  const lease = await directory.access(key, scope, false);
  check(lease.state === 'available' && lease.revision === revision);
  const { previewKey, originalKey } = photoKeys(lease, { dispatch_id: lease.dispatchId });
  const sha256 = preview ? lease.previewSha256 : lease.sha256,
    byteSize = preview ? lease.previewBytes : lease.byteSize;
  const contentType = preview ? 'image/jpeg' : lease.contentType;
  const bytes = await runtime.objects.readVerifiedCandidate(
    { key: preview ? previewKey : originalKey, byteSize, sha256, contentType },
    key.signal,
  );
  try {
    check(bytes.length === byteSize && createHash('sha256').update(bytes).digest('hex') === sha256);
    // A correction or archive during a slow storage read invalidates this handoff.
    if (preview) {
      const current = await directory.access(key, scope, false);
      check(
        current.state === 'available' &&
          current.revision === revision &&
          current.dispatchId === lease.dispatchId &&
          current.previewSha256 === sha256 &&
          current.previewBytes === byteSize,
      );
    } else await directory.recordDownload(key, lease);
    key.signal.throwIfAborted();
    const name = photoFileName(lease.photoId, lease.contentType, preview);
    return new Response(bytes as BodyInit, {
      headers: {
        'content-type': contentType,
        'content-length': String(byteSize),
        'content-disposition': 'attachment; filename="' + name + '"',
        'cache-control': 'private, no-store',
        'x-crest-sha256': sha256,
        'referrer-policy': 'no-referrer',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
      },
    });
  } finally {
    bytes.fill(0);
  }
}
export function createOwnerRecordHttp(
  config: Config,
  provider: Parameters<typeof createOwnerRecordDirectory>[1],
  tokens: Parameters<typeof createOwnerRecordDirectory>[2],
  photos?: DropoffPhotoRuntime,
) {
  if (photos) {
    const storage = new URL(photos.stagingOrigin);
    check(
      photos.serviceDispatch &&
        storage.origin === photos.stagingOrigin &&
        (config.environment === 'test'
          ? storage.hostname === '127.0.0.1' && storage.port && ['http:', 'https:'].includes(storage.protocol)
          : productionCapability(config, 'dropoffPhotos') &&
            /^https:\/\/[a-f0-9]{32}\.r2\.cloudflarestorage\.com$/.test(photos.stagingOrigin)),
    );
  }
  const resolve = createTrustedTransport(config),
    csrf = createSessionCsrfVerifier(config),
    imageCsrf = createConditionPhotoCsrfVerifier(config);
  const admit = createSessionRequestAdmission(config),
    directory = createOwnerRecordDirectory(config, provider, tokens);
  return async (request: Request, peer: ReturnType<typeof transportFromIncomingMessage>) => {
    let started = false;
    try {
      resolve(request, peer);
      const url = new URL(request.url),
        route = url.pathname.slice(ownerRecordPrefix.length) as keyof typeof routes;
      if (
        !url.pathname.startsWith(ownerRecordPrefix) ||
        url.search ||
        url.hash ||
        !Object.hasOwn(routes, route)
      )
        return ownerRecordFailure(404);
      if (request.method !== 'POST') return ownerRecordFailure(405);
      if (request.headers.has('range')) return ownerRecordFailure(416);
      check(!request.headers.has('content-encoding'));
      const timeout = route === 'upload' ? 120000 : route === 'verify' ? 105000 : 40000;
      const signal = AbortSignal.any([request.signal, AbortSignal.timeout(timeout)]);
      const bounded = new Request(request, { signal }),
        credential = readBrowserCookies(bounded.headers).session;
      check(credential);
      const key = { credential, signal };
      const sessionId = await (route === 'upload' ? imageCsrf : csrf)(bounded, credential, signal);
      check(
        bounded.headers.get('x-crest-edit-binding') === businessEditBinding(config.businessId, sessionId),
      );
      if (!(await admit(credential, 'ordinary', signal))) return ownerRecordFailure(429);
      const input =
        route === 'upload'
          ? { photoId: bounded.headers.get('x-crest-photo'), epoch: bounded.headers.get('x-crest-epoch') }
          : await readNestedJsonBody(bounded, routes[route], route === 'save' ? 49152 : 4096);
      if (route === 'live') return privateJsonResponse(await directory.live(key, liveAfter(input)));
      if (route === 'relationships')
        return privateJsonResponse(await directory.relationships(key, relationshipQuery(input)));
      if (route === 'travel') return privateJsonResponse(await directory.travel(key, travelQuery(input)));
      if (route === 'outreach')
        return privateJsonResponse(await directory.outreach(key, outreachQuery(input)));
      if (route === 'preferences') {
        check('revision' in input && (input.revision === null || integer(input.revision)));
        return privateJsonResponse(await directory.preferences(key, input.revision));
      }
      if (route === 'devices') {
        check('after' in input && (input.after === null || hash(input.after)));
        return privateJsonResponse(await directory.devices(key, input.after));
      }
      if (route === 'reduce') {
        const command = deviceReduction(input);
        started = true;
        return privateJsonResponse(await directory.reduce(key, command));
      }
      if (route === 'save') {
        const command = fieldCommand(input);
        if (command.topic === 'photo' && !photos) return ownerRecordFailure(404);
        started = true;
        return privateJsonResponse(await directory.save(key, command));
      }
      if (!photos?.serviceDispatch) return ownerRecordFailure(404);
      if (route === 'attention') {
        check('jobId' in input && (input.jobId === null || uuid(input.jobId)));
        return privateJsonResponse(await directory.attention(key, input.jobId));
      }
      if (route === 'photos') return privateJsonResponse(await directory.photos(key, albumRequest(input)));
      check(uuid(input.photoId) && uuid(input.epoch));
      const scope = { photoId: input.photoId, epoch: input.epoch };
      if (route === 'upload') {
        started = true;
        return await relay(request, bounded, key, scope, directory, photos);
      }
      if (route === 'verify') {
        await directory.access(key, scope, true);
        started = true;
        await photos.serviceDispatch(credential, config.businessId, scope.photoId, scope.epoch, signal);
        return privateJsonResponse(
          await directory.photos(key, { scope: 'photo', target: scope.photoId, after: null }),
        );
      }
      check(
        'variant' in input &&
          (input.variant === 'preview' || input.variant === 'original') &&
          'revision' in input &&
          integer(input.revision),
      );
      started = true;
      return await file(key, scope, input.revision, input.variant === 'preview', directory, photos);
    } catch {
      return ownerRecordFailure(started ? 503 : 400);
    }
  };
}
