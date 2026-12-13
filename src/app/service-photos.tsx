'use client';
import {
  lazy,
  Suspense,
  createContext,
  useContext,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { photoAttention, type PhotoAttention, type AlbumRequest } from '../operations/service-photo-contract';
import { ownerJson, ownerSession, type OwnerScope } from '../client/owner-records';
import { businessSettings } from '../client/business-settings';
import { useOwnerScope } from './workspace-protection';

const Album = lazy(() => import('./photo-album'));
const titles = {
  lead: 'Inquiry photos',
  quote: 'Quote photos',
  job: 'Job photos',
  vehicle: 'Vehicle photos',
  customer: 'Customer photos',
  attention: 'Photo uploads',
};
export type Location = { scope: keyof typeof titles; target: AlbumRequest['target']; checkUploads?: boolean };
export function ServicePhotos(location: Location) {
  const owner = useOwnerScope();
  if (!owner?.photos) return null;
  return (
    <PhotoPanel
      key={[owner.binding, location.scope, location.target, owner.epoch].join(':')}
      owner={owner}
      location={location}
    />
  );
}

function UploadNotice({ owner, jobId }: { owner: OwnerScope; jobId: string | null }) {
  const [value, setValue] = useState<PhotoAttention | null>();
  useEffect(() => {
    const request = new AbortController();
    const { signal } = request;
    // Piggyback on this page’s session check. Do not renew an idle session.
    const proof = owner.currentProof?.();
    async function load() {
      if (!proof) throw Error();
      const session = await ownerSession(owner, signal, proof);
      const response = await ownerJson(session, 'attention', { jobId });
      return photoAttention(response, owner.businessId, jobId);
    }
    void load()
      .catch(() => null)
      .then((next) => {
        if (!signal.aborted) setValue(next);
      });
    return () => request.abort();
  }, [jobId, owner]);
  const problems = value && value.pending + value.failed + value.quarantined + value.expired;
  if (value && problems === 0 && jobId) return null;
  return (
    <div className="evidence-alert" data-warning={value === null || !!problems} role="status">
      {value === undefined ? (
        'Checking uploads…'
      ) : value === null ? (
        'Upload status unavailable. Check your photos before continuing.'
      ) : problems ? (
        <>
          <strong>
            {problems} {problems === 1 ? 'photo needs' : 'photos need'} attention
          </strong>
          <span>
            {[
              value.pending && value.pending + ' pending',
              value.failed && value.failed + ' failed',
              value.quarantined && value.quarantined + ' quarantined',
              value.expired && value.expired + ' expired',
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {jobId && <span>Completing this visit leaves these uploads unresolved.</span>}
        </>
      ) : (
        'No unfinished uploads at last check.'
      )}
    </div>
  );
}

function PhotoPanel({ owner, location }: { owner: OwnerScope; location: Location }) {
  const open = useContext(OpenAlbum);
  const [revision, setRevision] = useState(0);
  const title = titles[location.scope];
  return (
    <section aria-label={title} className="photo-panel">
      <button
        type="button"
        className="evidence-toggle"
        aria-haspopup="dialog"
        onClick={() => open?.({ owner, location, changed: () => setRevision((v) => v + 1) })}
      >
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M3.5 6.5h3.2l2-3h6.6l2 3h3.2a1.5 1.5 0 0 1 1.5 1.5v11a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 19V8a1.5 1.5 0 0 1 1.5-1.5Z" />
          <circle cx="12" cy="13" r="4.1" />
        </svg>
        <span>{title}</span>
        <svg
          viewBox="0 0 16 16"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          aria-hidden="true"
        >
          <path d="m6 3 5 5-5 5" />
        </svg>
      </button>
      {(location.checkUploads || location.scope === 'attention') && (
        <UploadNotice key={revision} owner={owner} jobId={location.target} />
      )}
    </section>
  );
}

type Visit = { location: Location; owner: OwnerScope; changed: () => void };
const OpenAlbum = createContext<((visit: Visit) => void) | null>(null);

// The native camera can background a mobile browser. The CRM editor still
// clears on hide. Keep the file input in a separate, time-limited dialog so
// that the OS can return the selection without persisting a local draft.
export function PhotoHost({ children }: { children: ReactNode }) {
  const scope = useOwnerScope();
  const [visit, setVisit] = useState<Visit>();
  const close = useCallback(() => setVisit(undefined), []);
  const same =
    visit && scope?.photos && visit.owner.binding === scope.binding && visit.owner.epoch === scope.epoch;
  return (
    <OpenAlbum value={setVisit}>
      {children}
      {same && <PhotoDialog visit={visit} dismiss={close} />}
    </OpenAlbum>
  );
}

function PhotoDialog({ visit, dismiss }: { visit: Visit; dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const picking = useRef(0);
  const request = useRef<AbortController | null>(null);
  const expiry = useRef<number | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [shield, setShield] = useState<'private' | 'checking' | 'denied' | null>(null);
  const id = useId();
  const { owner, location } = visit;

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    heading.current?.focus();
    return () => {
      element.close();
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    const clear = () => {
      request.current?.abort();
      dismiss();
    };
    function hide() {
      if (document.visibilityState !== 'hidden') return;
      // Only a real chooser may outlive a visibility change. A normal tab switch
      // immediately drops all rows, selected files and open private previews.
      if (picking.current <= performance.now()) {
        clear();
        return;
      }
      request.current?.abort();
      setShield('private');
      window.clearTimeout(expiry.current);
      expiry.current = window.setTimeout(clear, Math.max(0, picking.current - performance.now()));
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', clear);
    return () => {
      window.clearTimeout(expiry.current);
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', clear);
    };
  }, [dismiss]);
  async function resume() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setShield('checking');
    try {
      const session = await ownerSession(owner, controller.signal);
      const latest = await businessSettings.settings(session.proof, controller.signal);
      controller.signal.throwIfAborted();
      if (
        !latest.servicePhotos ||
        latest.binding !== owner.binding ||
        latest.context.businessId !== owner.businessId ||
        latest.context.recoveryEpoch !== owner.epoch
      )
        throw Error();
      picking.current = 0;
      window.clearTimeout(expiry.current);
      setShield(null);
      heading.current?.focus();
    } catch {
      if (!controller.signal.aborted) setShield('denied');
    }
  }

  return (
    <dialog
      className="photo-panel photo-dialog"
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        picking.current = 0;
        if (event.currentTarget === event.target) {
          event.preventDefault();
          if (!busy) dismiss();
        }
      }}
      onClickCapture={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === 'file')
          picking.current = performance.now() + 120000;
      }}
      onChangeCapture={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === 'file') picking.current = 0;
      }}
    >
      <div className="photo-dialog-bar">
        <h2 tabIndex={-1} ref={heading} id={id}>
          {shield ? 'Private upload' : titles[location.scope]}
        </h2>
        <button type="button" className="secondary" disabled={busy && !shield} onClick={dismiss}>
          {shield ? 'Discard' : 'Done'}
        </button>
      </div>
      {shield && (
        <div className="evidence-body">
          <p className="field-help" role="status">
            {shield === 'denied'
              ? 'Access could not be verified. Reopen the record to start again.'
              : 'Check access to continue with the selected photos. Unsaved files are discarded after two minutes.'}
          </p>
          <button type="button" disabled={shield !== 'private'} onClick={() => void resume()}>
            {shield === 'checking' ? 'Checking access…' : 'Continue adding photos'}
          </button>
        </div>
      )}
      <div hidden={shield !== null}>
        <Suspense fallback={<p role="status">Opening photos…</p>}>
          <Album owner={owner} location={location} changed={visit.changed} lock={setBusy} />
        </Suspense>
      </div>
    </dialog>
  );
}
