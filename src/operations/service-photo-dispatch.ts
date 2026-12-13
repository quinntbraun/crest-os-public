import 'server-only';
import type { ReceiptDispatch } from '../bookkeeping/expenses/receipt-http.ts';
import { FileIntakeError } from '../files/validated-file-intake.ts';
import type { createPhotoAttestationDirectory } from './owner-record-directory.ts';
import { parsePhotoMetadata } from './dropoff-photo-workflow.ts';
import { createPhotoIntake } from './photo-intake.ts';
import { check } from './field-values.ts';

export function createServicePhotoDispatcher(
  directory: ReturnType<typeof createPhotoAttestationDirectory>,
  ...services: Parameters<typeof createPhotoIntake>
): ReceiptDispatch {
  const intake = createPhotoIntake(...services);
  return async (credential, businessId, photoId, epoch, signal) => {
    const key = { credential, signal };
    const reservation = await directory.pending(key, { photoId, epoch });
    check(businessId === reservation.businessId);
    const input = {
      dispatch_id: reservation.dispatchId,
      byte_size: reservation.byteSize,
      declared_type: reservation.contentType,
    };
    let metadata;
    try {
      metadata = parsePhotoMetadata(await intake(reservation, input, signal, reservation.sha256), input);
      check(metadata.sha256 === reservation.sha256);
    } catch (error) {
      signal.throwIfAborted();
      // Transport and infrastructure errors are uncertain. Leave the reservation
      // available for inspection and retry instead of fabricating a rejection.
      if (
        !(error instanceof FileIntakeError) ||
        (error.code !== 'FILE_INTAKE_MISMATCH' && error.code !== 'FILE_QUARANTINED')
      )
        throw error;
      return directory.attest(key, reservation, {
        action: error.code === 'FILE_INTAKE_MISMATCH' ? 'fail' : 'quarantine',
      });
    }
    signal.throwIfAborted();
    await directory.attest(key, reservation, { action: 'publish', metadata });
  };
}
