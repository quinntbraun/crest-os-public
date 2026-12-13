'use client';
import { useEffect, useRef, useState } from 'react';
import { fetchPhoto, photoHistory, uploadPhoto, verifyPhoto } from '../client/service-photos';
import { saveOwnerRecord, type OwnerSession } from '../client/owner-records';
import type { Album, PhotoVersion, ServicePhoto } from '../operations/service-photo-contract';
import type { OwnerWork } from './owner-action';
import { categoryNames, PhotoCapture, photoBytes } from './photo-capture';

const actions = {
  reserve: 'Upload reserved',
  publish: 'Verified',
  fail: 'Checksum mismatch',
  quarantine: 'Quarantined',
  edit: 'Details changed',
  archive: 'Archived',
  restore: 'Restored',
};
const timestamps = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const label = (v: PhotoVersion) =>
  v.subject.jobWide
    ? 'Whole job'
    : v.subject.jobVehicleId
      ? 'Vehicle'
      : v.subject.familyId
        ? 'Quote'
        : 'Lead';
export function displayTime(stamp: string) {
  return timestamps.format(new Date(stamp));
}
export function photoState(photo: ServicePhoto, album: Album) {
  if (photo.version.state === 'pending' && Date.parse(album.observedAt) >= Date.parse(photo.expiresAt))
    return 'Expired';
  return {
    pending: 'Pending',
    failed: 'Failed',
    available: 'Verified',
    quarantined: 'Quarantined',
    archived: 'Archived',
  }[photo.version.state];
}

function History({ work, photo }: { work: OwnerWork; photo: ServicePhoto }) {
  const [page, setPage] = useState<Album<PhotoVersion>>();
  const load = (after: string | null) =>
    void work.run('Loading photo history…', async (session) => {
      const next = await photoHistory(session, photo.photoId, after);
      session.signal.throwIfAborted();
      if (!after && next.entries[0]?.revision !== photo.version.revision) throw Error();
      setPage(next);
    });
  return (
    <div className="photo-history">
      {page && (
        <ol>
          {page.entries.map((v) => (
            <li key={v.id}>
              <strong>
                {v.revision} · {actions[v.action]}
              </strong>
              <time dateTime={v.recordedAt}>{displayTime(v.recordedAt)}</time>
              <span>
                {label(v)} · {categoryNames[v.category]}
                {v.caption && ' · ' + v.caption}
              </span>
              {v.reason && v.action !== 'fail' && v.action !== 'quarantine' && <p>{v.reason}</p>}
              {v.vehicleId && <a href={'/vehicles?vehicle=' + v.vehicleId}>View linked vehicle</a>}
              {v.subject.jobId && <a href={'/schedule?job=' + v.subject.jobId}>View saved job</a>}
            </li>
          ))}
        </ol>
      )}
      <div className="photo-tools">
        <button
          type="button"
          disabled={work.inFlight}
          className="secondary"
          onClick={() => (page ? setPage(undefined) : load(null))}
        >
          {page ? 'Hide history' : 'Show history'}
        </button>
        {page?.request.after && (
          <button type="button" className="secondary" disabled={work.inFlight} onClick={() => load(null)}>
            Latest
          </button>
        )}
        {page?.more && (
          <button
            type="button"
            className="secondary"
            disabled={work.inFlight}
            onClick={() => load(page.entries.at(-1)!.id)}
          >
            Older changes
          </button>
        )}
      </div>
    </div>
  );
}

function Files({ work, photo }: { work: OwnerWork; photo: ServicePhoto }) {
  const [file, setFile] = useState<{ url: string; name: string; preview: boolean }>();
  const mounted = useRef(false);
  const current = useRef('');
  function close() {
    if (current.current) URL.revokeObjectURL(current.current);
    current.current = '';
    setFile(undefined);
  }
  useEffect(() => {
    mounted.current = true;
    const hide = () => {
      if (document.visibilityState === 'hidden') close();
    };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', close);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', close);
      if (current.current) URL.revokeObjectURL(current.current);
    };
  }, []);
  useEffect(() => {
    if (!file) return;
    const timer = window.setTimeout(close, 90000);
    return () => window.clearTimeout(timer);
  }, [file]);
  function open(preview: boolean) {
    close();
    void work.run(
      preview ? 'Verifying private preview…' : 'Verifying original and recording access…',
      async (session) => {
        const { blob, name } = await fetchPhoto(session, photo, preview);
        if (!mounted.current || document.visibilityState !== 'visible' || session.signal.aborted) return;
        current.current = URL.createObjectURL(blob);
        setFile({ url: current.current, name, preview });
      },
    );
  }
  return (
    <>
      {file?.preview && (
        <figure className="evidence-viewer">
          <img
            src={file.url}
            alt={photo.version.caption ?? categoryNames[photo.version.category] + ' photo'}
          />
          <figcaption>Private preview · closes after 90 seconds</figcaption>
        </figure>
      )}
      <div className="photo-tools">
        {file ? (
          <button type="button" className="secondary" onClick={close}>
            Close file
          </button>
        ) : (
          <button type="button" disabled={work.inFlight || !work.scope.epoch} onClick={() => open(true)}>
            View photo
          </button>
        )}
        {file && !file.preview ? (
          <a className="primary-action" href={file.url} download={file.name}>
            Save original file
          </a>
        ) : (
          <button
            type="button"
            className="secondary"
            disabled={work.inFlight || !work.scope.epoch}
            onClick={() => open(false)}
          >
            Prepare original
          </button>
        )}
      </div>
      {file && !file.preview && (
        <p className="field-help">Keep downloaded copies private. This link closes in 90 seconds.</p>
      )}
    </>
  );
}

type Props = {
  photo: ServicePhoto;
  album: Album;
  work: OwnerWork;
  refresh: (session: OwnerSession) => Promise<void>;
};
export function PhotoActions({ photo, album, work, refresh }: Props) {
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | 'replace' | null>(null);
  const status = photoState(photo, album),
    v = photo.version,
    subject = v.subject;
  const ready = status === 'Verified',
    archived = status === 'Archived';
  const related = album.request.scope === 'related';
  const done = () => setMode(null);
  const retry = (file?: File) =>
    void work.run(
      file ? 'Checking the original…' : 'Checking for a staged upload…',
      async (session, progress) => {
        const result = file
          ? await uploadPhoto(
              session,
              file,
              v,
              (step) => progress(step === 'uploading' ? 'Uploading original…' : 'Checking file…'),
              photo,
            )
          : await verifyPhoto(session, photo.photoId);
        await refresh(session);
        return result.version.state === 'available'
          ? 'Photo verified and saved.'
          : 'Upload could not be verified. Check the updated record.';
      },
    );
  const change = (action: 'archive' | 'restore', reason: string) =>
    void work.run('Saving…', async (session) => {
      await saveOwnerRecord(session, {
        topic: 'photo',
        body: { photoId: photo.photoId, action, revision: v.revision, reason: reason.trim(), detail: {} },
      });
      await refresh(session);
      done();
      return action === 'archive' ? 'Archived. The history is retained.' : 'Photo restored.';
    });
  return (
    <div className="photo-actions">
      {v.caption && <p>{v.caption}</p>}
      <div className="photo-origin">
        <span>
          {photo.contentType.slice(6).toUpperCase()} · {photoBytes(photo.byteSize)}
          {photo.width && ' · ' + photo.width + ' × ' + photo.height}
        </span>
        {photo.capturedAt && <span>Device estimate · {displayTime(photo.capturedAt)}</span>}
        {photo.verifiedAt && <span>Verified · {displayTime(photo.verifiedAt)}</span>}
        {!photo.verifiedAt && <span>Requested · {displayTime(photo.reservedAt)}</span>}
      </div>
      {ready && <Files photo={photo} work={work} />}
      {status === 'Pending' && (
        <>
          <p>
            Verification is incomplete. Check the staged upload or select the same file again before{' '}
            {displayTime(photo.expiresAt)}.
          </p>
          <div className="photo-tools">
            <button type="button" onClick={() => retry()} disabled={work.blocked}>
              Check upload
            </button>
            <label className="photo-picker">
              Retry same file
              <input
                disabled={work.blocked}
                type="file"
                accept="image/jpeg,image/png,image/heic,.heic"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) retry(file);
                }}
              />
            </label>
          </div>
        </>
      )}
      {status === 'Quarantined' && (
        <p>
          The decoder rejected this file. Choose a different image. This attempt has no verified original.
        </p>
      )}
      {status === 'Failed' && (
        <p>The uploaded bytes did not match the original. Check the source before starting again.</p>
      )}
      {status === 'Expired' && <p>The upload window closed. This attempt has no verified original.</p>}
      {archived && <p>Archive reason · {v.reason}</p>}
      {mode === 'edit' || mode === 'replace' ? (
        <PhotoCapture
          album={album}
          work={work}
          refresh={refresh}
          done={done}
          {...(mode === 'edit' ? { edit: photo } : { replace: photo })}
        />
      ) : mode === 'archive' || mode === 'restore' ? (
        <form
          className="archive-photo"
          onSubmit={(event) => {
            event.preventDefault();
            change(mode, String(new FormData(event.currentTarget).get('reason') ?? ''));
          }}
        >
          <p>
            {mode === 'archive'
              ? 'The original and all changes stay in the private record. Pending attempts close.'
              : 'This makes the verified photo available again.'}
          </p>
          <label>
            Reason to {mode}
            <input name="reason" required maxLength={600} pattern=".*[^ ].*" />
          </label>
          <div className="photo-tools">
            <button type="submit" disabled={work.blocked}>
              {mode === 'archive' ? 'Confirm archive' : 'Confirm restore'}
            </button>
            <button type="button" className="secondary" disabled={work.inFlight} onClick={done}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="photo-tools">
          {ready && (
            <button
              type="button"
              disabled={work.blocked}
              className={related ? '' : 'secondary'}
              onClick={() => setMode('edit')}
            >
              {related ? 'Attach to job' : 'Edit details'}
            </button>
          )}
          {['Failed', 'Quarantined', 'Expired'].includes(status) && (
            <button type="button" disabled={work.blocked} onClick={() => setMode('replace')}>
              Start new upload
            </button>
          )}
          {!related && !archived && (
            <button
              type="button"
              className="secondary"
              disabled={work.blocked}
              onClick={() => setMode('archive')}
            >
              Archive
            </button>
          )}
          {archived && photo.verifiedAt && (
            <button
              type="button"
              className="secondary"
              disabled={work.blocked}
              onClick={() => setMode('restore')}
            >
              Restore
            </button>
          )}
        </div>
      )}
      <History work={work} photo={photo} />
      <div className="photo-links">
        {subject.jobId && album.request.scope !== 'job' && (
          <a href={'/schedule?job=' + subject.jobId}>Open job</a>
        )}
        {subject.leadId && album.request.scope !== 'lead' && (
          <a href={'/leads?lead=' + subject.leadId}>Open lead</a>
        )}
        {photo.customerId && album.request.scope !== 'customer' && (
          <a href={'/customers?customer=' + photo.customerId}>Open customer</a>
        )}
      </div>
    </div>
  );
}
