import { check, exact, oneOf, uuid } from '../operations/field-values.ts';
import { albumRequest, mediaTypes, photoAlbum, photoFileName } from '../operations/service-photo-contract.ts';
import type {
  Album,
  AlbumRequest,
  Attribution,
  MediaType,
  PhotoVersion,
  ServicePhoto,
} from '../operations/service-photo-contract.ts';
import { conditionPhotoType } from './dropoff-photos';
import { readPrivateOriginalFile } from './private-original-file';
import {
  activeEpoch,
  ownerJson,
  ownerResponse,
  saveOwnerRecord,
  OwnerRecordError,
  type OwnerSession,
} from './owner-records';

export async function loadAlbum(session: OwnerSession, filter: AlbumRequest): Promise<Album> {
  const request = albumRequest(filter);
  check(request.scope !== 'history');
  return photoAlbum(await ownerJson(session, 'photos', request), request, session.scope.businessId) as Album;
}
export async function photoHistory(session: OwnerSession, photoId: string, after: string | null = null) {
  const request = albumRequest({ scope: 'history', target: photoId, after });
  return photoAlbum(
    await ownerJson(session, 'photos', request),
    request,
    session.scope.businessId,
  ) as Album<PhotoVersion>;
}

export type UploadStep = 'checking' | 'reserving' | 'uploading' | 'verifying';
export function photoType(file: File): MediaType | null {
  const value = conditionPhotoType(file);
  return oneOf(value, mediaTypes) ? value : null;
}
async function fileIdentity(file: File, signal: AbortSignal) {
  const contentType = photoType(file);
  if (!contentType) throw new OwnerRecordError('invalid');
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    signal.throwIfAborted();
    check(bytes.byteLength === file.size);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    signal.throwIfAborted();
    return {
      sha256: Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join(''),
      contentType,
      byteSize: bytes.byteLength,
    };
  } finally {
    bytes.fill(0);
  }
}
export async function verifyPhoto(session: OwnerSession, photoId: string) {
  check(uuid(photoId));
  const request: AlbumRequest = { scope: 'photo', target: photoId, after: null };
  const result = photoAlbum(
    await ownerJson(session, 'verify', { photoId, epoch: activeEpoch(session) }),
    request,
    session.scope.businessId,
  ) as Album;
  const current = result.entries[0];
  check(current && ['available', 'quarantined', 'failed'].includes(current.version.state));
  return current;
}
export async function uploadPhoto(
  session: OwnerSession,
  file: File,
  attribution: Attribution,
  progress: (next: UploadStep) => void,
  prior?: ServicePhoto,
  capturedAt: string | null = null,
) {
  const epoch = activeEpoch(session);
  progress('checking');
  const identity = await fileIdentity(file, session.signal);
  const photoId = prior?.photoId ?? crypto.randomUUID();
  if (prior) {
    if (
      prior.version.state !== 'pending' ||
      prior.sha256 !== identity.sha256 ||
      prior.byteSize !== identity.byteSize ||
      prior.contentType !== identity.contentType
    )
      throw Error('PHOTO_ORIGINAL_MISMATCH');
  } else {
    progress('reserving');
    const saved = await saveOwnerRecord(session, {
      topic: 'photo',
      body: {
        action: 'reserve',
        photoId,
        revision: 0,
        reason: null,
        detail: { ...attribution, ...identity, capturedAt },
      },
    });
    check(saved.id === photoId);
  }
  progress('uploading');
  const reply = await ownerJson(session, 'upload', file, {
    'content-type': identity.contentType,
    'x-crest-photo': photoId,
    'x-crest-epoch': epoch,
  });
  check(exact(reply, ['state', 'photoId']) && reply.state === 'uploaded' && reply.photoId === photoId);
  progress('verifying');
  const result = await verifyPhoto(session, photoId);
  check(
    result.sha256 === identity.sha256 &&
      result.byteSize === identity.byteSize &&
      result.contentType === identity.contentType,
  );
  return result;
}

export async function fetchPhoto(session: OwnerSession, photo: ServicePhoto, preview: boolean) {
  check(photo.version.state === 'available' && photo.previewSha256 && photo.previewBytes);
  const variant = preview ? 'preview' : 'original';
  const response = await ownerResponse(session, 'file', {
    variant,
    photoId: photo.photoId,
    revision: photo.version.revision,
    epoch: activeEpoch(session),
  });
  const file = await readPrivateOriginalFile(
    response,
    session.signal,
    preview
      ? { byteSize: photo.previewBytes, sha256: photo.previewSha256, mediaType: 'image/jpeg' }
      : { byteSize: photo.byteSize, sha256: photo.sha256, mediaType: photo.contentType },
  );
  try {
    check(file.fileName === photoFileName(photo.photoId, photo.contentType, preview));
    session.signal.throwIfAborted();
    return { blob: new Blob([file.bytes], { type: file.mediaType }), name: file.fileName };
  } finally {
    file.bytes.fill(0);
  }
}
