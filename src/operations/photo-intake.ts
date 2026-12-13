import 'server-only';
import { createValidatedFileIntake } from '../files/validated-file-intake.ts';
import { PrivateObjectError } from '../files/private-object-store.ts';
import type { createPrivateObjectStore } from '../files/private-object-store.ts';
import type { createLocalSandboxValidator } from '../files/local-sandbox-validator.ts';

type Store = ReturnType<typeof createPrivateObjectStore>;
type Subject = Readonly<{ businessId: string; photoId: string }>;
type Reservation = Readonly<{
  dispatch_id: string;
  declared_type: 'image/jpeg' | 'image/png' | 'image/heic';
  byte_size: number;
}>;

export function photoKeys(scope: Subject, reservation: Pick<Reservation, 'dispatch_id'>) {
  const parent = scope.businessId,
    serverId = reservation.dispatch_id;
  return {
    stagingKey: `staging/${parent}/${scope.photoId}/${serverId}`,
    originalKey: `originals/${parent}/${serverId}`,
    previewKey: `previews/${parent}/${serverId}`,
  };
}

// Only a verified read of the same immutable key may resolve an uncertain
// previous write. There is no delete or overwrite path in this adapter.
export function createPhotoIntake(objects: Store, validator: ReturnType<typeof createLocalSandboxValidator>) {
  function reconciledWrite<Input extends Parameters<Store['writeOriginalCandidate']>[0]>(
    write: (input: Input, signal?: AbortSignal) => ReturnType<Store['writeOriginalCandidate']>,
  ) {
    return async (input: Input, signal?: AbortSignal) => {
      const digest = {
        key: input.key,
        byteSize: input.bytes.byteLength,
        sha256: input.sha256,
        contentType: input.contentType,
      };
      try {
        return await write(input, signal);
      } catch (error) {
        if (
          !(error instanceof PrivateObjectError) ||
          !['OBJECT_KEY_EXISTS', 'OBJECT_WRITE_UNCERTAIN'].includes(error.code)
        )
          throw error;
        const bytes = await objects.readVerifiedCandidate(digest, signal);
        bytes.fill(0);
        return Object.freeze({ key: digest.key, byteSize: digest.byteSize, sha256: digest.sha256 });
      }
    };
  }
  const intake = createValidatedFileIntake(
    {
      ...objects,
      writeOriginalCandidate: reconciledWrite(objects.writeOriginalCandidate),
      writePreviewCandidate: reconciledWrite(objects.writePreviewCandidate),
    },
    validator,
  );
  return async (subject: Subject, reservation: Reservation, signal: AbortSignal, expectedSha256?: string) => {
    const prepared = await intake.prepare(
      {
        ...photoKeys(subject, reservation),
        businessId: subject.businessId,
        attemptId: subject.photoId,
        ...(expectedSha256 === undefined ? {} : { expectedSha256 }),
        dispatchId: reservation.dispatch_id,
        byteSize: reservation.byte_size,
        contentType: reservation.declared_type,
      },
      signal,
    );
    const { source, preview } = prepared;
    return {
      detected_type: source.detectedType,
      byte_size: source.byteSize,
      sha256: prepared.original.sha256,
      validation_version: prepared.validationVersion,
      width: source.width,
      height: source.height,
      display_width: source.displayWidth ?? null,
      display_height: source.displayHeight ?? null,
      bit_depth: source.bitDepth ?? null,
      preview_sha256: preview.sha256,
      preview_byte_size: preview.byteSize,
      preview_width: preview.width,
      preview_height: preview.height,
    };
  };
}
