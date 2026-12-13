'use client';
import { useEffectEvent, useEffect, useRef, useState } from 'react';
import { loadAlbum } from '../client/service-photos';
import type { OwnerScope, OwnerSession } from '../client/owner-records';
import type { Album, AlbumRequest, ServicePhoto } from '../operations/service-photo-contract';
import type { Location } from './service-photos';
import { OwnerFeedback, useOwnerWork } from './owner-action';
import { categoryNames, PhotoCapture } from './photo-capture';
import { displayTime, photoState, PhotoActions } from './photo-actions';

function subjectName(photo: ServicePhoto) {
  const subject = photo.version.subject;
  return photo.vehicleLabel ?? (subject.jobWide ? 'Whole job' : subject.familyId ? 'Quote' : 'Lead');
}

export default function PhotoAlbum({
  owner,
  location,
  changed,
  lock,
}: {
  owner: OwnerScope;
  location: Location;
  changed: () => void;
  lock: (busy: boolean) => void;
}) {
  const work = useOwnerWork(owner);
  const [album, setAlbum] = useState<Album>();
  const [open, setOpen] = useState<string>();
  const [adding, setAdding] = useState(false);
  const start = useRef<HTMLDivElement>(null);
  const { target, scope } = location;
  const related = album?.request.scope === 'related';
  const allowCapture = scope === 'lead' || scope === 'quote' || scope === 'job';
  const top = () => {
    requestAnimationFrame(() => {
      start.current?.focus();
    });
  };
  const filter = (fromPrevious: boolean, after: string | null = null): AlbumRequest => ({
    scope: fromPrevious ? 'related' : scope,
    target,
    after,
  });
  async function show(session: OwnerSession, request: AlbumRequest) {
    const next = await loadAlbum(session, request);
    session.signal.throwIfAborted();
    setAlbum(next);
    setOpen(undefined);
  }
  async function refresh(session: OwnerSession) {
    changed();
    await show(session, filter(!!related));
    top();
  }
  function browse(fromPrevious = false, after: string | null = null) {
    void work.run('Loading photos…', async (session) => {
      await show(session, filter(fromPrevious, after));
      changed();
      top();
    });
  }
  const { inFlight } = work;
  const load = useEffectEvent(
    () => void work.run('Loading photos…', (session) => show(session, { scope, target, after: null })),
  );
  // A disclosure mounts this component only in response to opening an album.
  useEffect(() => {
    const timer = window.setTimeout(() => load(), 0);
    return () => clearTimeout(timer);
  }, [scope, target]);
  useEffect(() => {
    lock(inFlight);
    return () => lock(false);
  }, [inFlight, lock]);
  const entries = album?.entries ?? [];
  return (
    <div className="evidence-body">
      <div ref={start} tabIndex={-1} className="photo-intro">
        <p className="field-help">
          {scope === 'attention'
            ? 'Incomplete uploads stay here until verified or archived.'
            : related
              ? 'Attach a verified lead or quote photo to this visit. Its original link stays intact.'
              : scope === 'job'
                ? 'Private work photos. Record custody handoffs separately.'
                : 'Private to Crest. Kept out of customer documents.'}
        </p>
        <OwnerFeedback work={work} reload={refresh} />
      </div>
      {!adding && (
        <div className="photo-tools">
          {album && allowCapture && !related && (
            <button
              type="button"
              disabled={work.blocked}
              onClick={() => {
                setOpen(undefined);
                setAdding(true);
              }}
            >
              Add photos
            </button>
          )}
          {scope === 'job' && (
            <button type="button" className="secondary" disabled={inFlight} onClick={() => browse(!related)}>
              {related ? 'Job photos' : 'From lead or quote'}
            </button>
          )}
          <button type="button" className="secondary" disabled={inFlight} onClick={() => browse(!!related)}>
            Refresh photos
          </button>
        </div>
      )}
      {adding && album && (
        <PhotoCapture
          album={album}
          work={work}
          refresh={refresh}
          done={() => {
            setAdding(false);
            top();
          }}
        />
      )}
      {album && entries.length === 0 && !adding && (
        <p className="photo-empty">
          {scope === 'attention'
            ? 'No unresolved uploads.'
            : related
              ? 'No earlier photos to attach.'
              : 'No photos saved here yet.'}
        </p>
      )}
      {entries.length > 0 && album && (
        <ul className="photo-list">
          {entries.map((photo) => {
            const id = photo.photoId,
              v = photo.version,
              selected = open === id,
              status = photoState(photo, album);
            return (
              <li key={id + ':' + v.revision}>
                <button
                  type="button"
                  disabled={inFlight || adding}
                  className="photo-entry"
                  aria-expanded={selected}
                  onClick={() => setOpen(selected ? undefined : id)}
                >
                  <span>
                    <strong>
                      {categoryNames[v.category]} · {subjectName(photo)}
                    </strong>
                    <span>
                      {photo.customerName && scope === 'attention' && photo.customerName + ' · '}
                      {displayTime(photo.reservedAt)}
                    </span>
                    {v.caption && !selected && <span>{v.caption}</span>}
                  </span>
                  <span className="photo-status" data-state={status}>
                    {status}
                  </span>
                </button>
                {selected && <PhotoActions album={album} photo={photo} work={work} refresh={refresh} />}
              </li>
            );
          })}
        </ul>
      )}
      {album && (album.more || album.request.after) && (
        <div className="photo-tools">
          {album.request.after && (
            <button
              type="button"
              className="secondary"
              disabled={inFlight || adding}
              onClick={() => browse(!!related)}
            >
              Latest photos
            </button>
          )}
          {album.more && (
            <button
              type="button"
              className="secondary"
              disabled={inFlight || adding}
              onClick={() => browse(!!related, entries.at(-1)!.photoId)}
            >
              Older photos
            </button>
          )}
        </div>
      )}
    </div>
  );
}
