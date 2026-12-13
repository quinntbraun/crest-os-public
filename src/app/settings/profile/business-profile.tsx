'use client';
import { useEffect, useState, useRef } from 'react';
import {
  ownerSession,
  ownerIssue,
  saveOwnerRecord,
  type OwnerScope,
  type OwnerSession,
} from '../../../client/owner-records';
import { readPreferences } from '../../../client/owner-preferences';
import type { OwnerProfile, PreferenceChange } from '../../../operations/owner-preferences-contract';
import { VerifiedOwner } from '../../verified-owner';
import { useOwnerWork, OwnerFeedback } from '../../owner-action';
import { ProfileEditor } from './profile-editor';

const clock = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
type Saved = NonNullable<OwnerProfile['version']>;
function Effective({ saved }: { saved: Saved }) {
  return <time dateTime={saved.effectiveAt}>{clock.format(new Date(saved.effectiveAt))}</time>;
}
function HistoryVersion({
  version,
  current,
  disabled,
  change,
}: {
  version: Saved;
  current: number;
  disabled: boolean;
  change: (revision: number) => void;
}) {
  const p = version.preferences;
  return (
    <div className="profile-version">
      <div className="profile-history-nav">
        <button
          type="button"
          className="secondary"
          disabled={disabled || version.revision <= 1}
          onClick={() => change(version.revision - 1)}
        >
          Earlier
        </button>
        <strong>
          Version {version.revision} of {current}
        </strong>
        <button
          type="button"
          className="secondary"
          disabled={disabled || version.revision >= current}
          onClick={() => change(version.revision + 1)}
        >
          Later
        </button>
      </div>
      <p>
        <Effective saved={version} /> · {version.reason}
      </p>
      <dl>
        <div>
          <dt>Registered name</dt>
          <dd>{version.legalName}</dd>
        </div>
        <div>
          <dt>Business time zone</dt>
          <dd>{version.timezone}</dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>
            {[p.displayName, p.phone, p.email, p.address, p.website].filter(Boolean).join(' · ') || 'Not set'}
          </dd>
        </div>
        <div>
          <dt>Accepted methods</dt>
          <dd>{p.methods.join(', ') || 'Not set'}</dd>
        </div>
        <div>
          <dt>Review link</dt>
          <dd>{p.reviewUrl || 'Not set'}</dd>
        </div>
        <div>
          <dt>Review message</dt>
          <dd>{p.reviewTemplate || 'Standard review message'}</dd>
        </div>
        <div>
          <dt>On the way</dt>
          <dd>{p.arrivalTemplate || 'Standard arrival message'}</dd>
        </div>
        <div>
          <dt>Booking</dt>
          <dd>{p.bookingTemplate || 'Standard confirmation'}</dd>
        </div>
        <div>
          <dt>Discounts</dt>
          <dd>
            {p.discounts
              .map(
                (d) =>
                  d.label +
                  ' · ' +
                  (d.kind === 'fixed' ? '$' + d.amount : d.amount + '%') +
                  (d.active ? '' : ' (inactive)'),
              )
              .join(', ') || 'None'}
          </dd>
        </div>
      </dl>
    </div>
  );
}

async function readLatest(session: OwnerSession) {
  const profile = await readPreferences(session);
  return { profile, remaining: profile.recentMs };
}
function Settings({ scope }: { scope: OwnerScope }) {
  const [profile, setProfile] = useState<OwnerProfile>();
  const [version, setVersion] = useState<Saved>();
  const [note, setNote] = useState('Loading your profile…');
  const [recent, setRecent] = useState(false);
  const expires = useRef<number | undefined>(undefined);
  const alert = useRef<HTMLDivElement>(null);
  const work = useOwnerWork(scope);
  const accept = ({ profile: snapshot, remaining }: Awaited<ReturnType<typeof readLatest>>) => {
    clearTimeout(expires.current);
    setRecent(remaining > 0);
    if (remaining > 0) expires.current = window.setTimeout(() => setRecent(false), remaining);
    setVersion(undefined);
    setProfile(snapshot);
    setNote('');
  };
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void ownerSession(scope, signal, scope.currentProof?.())
      .then(readLatest)
      .then(
        (value) => {
          if (!signal.aborted) accept(value);
        },
        (cause) => {
          if (!signal.aborted) setNote(ownerIssue(cause));
        },
      );
    return () => {
      controller.abort();
      clearTimeout(expires.current);
    };
  }, [scope]);
  const reload = async (session: OwnerSession) => accept(await readLatest(session));
  function browse(revision: number) {
    void work.run('Loading version ' + revision + '…', async (session) => {
      const page = await readPreferences(session, revision);
      if (page.version) setVersion(page.version);
    });
  }
  function save(body: PreferenceChange) {
    void work.run('Saving profile…', async (session) => {
      const result = await saveOwnerRecord(session, { topic: 'preferences', body });
      await reload(session);
      alert.current?.focus();
      return 'Profile saved. Version ' + result.revision + ' is now in your history.';
    });
  }
  return (
    <>
      <div ref={alert} tabIndex={-1}>
        {note && <p role="status">{note}</p>}
        <OwnerFeedback work={work} reload={reload} />
      </div>
      {!profile && note !== 'Loading your profile…' && (
        <button
          type="button"
          className="secondary"
          disabled={work.inFlight}
          onClick={() => void work.run('Checking profile…', reload)}
        >
          Reload profile
        </button>
      )}
      {profile && (
        <>
          <header className="profile-summary">
            <div>
              <h2>{profile.legalName}</h2>
              <p>
                {profile.version ? (
                  <>
                    <span>Version {profile.version.revision}</span> · Saved{' '}
                    <Effective saved={profile.version} />
                  </>
                ) : (
                  'Set your contact details and defaults.'
                )}
              </p>
            </div>
            <div className="profile-clock">
              <span>Business time zone</span>
              <strong>{profile.timezone}</strong>
            </div>
          </header>
          {profile.version && (
            <details
              className="profile-history"
              onToggle={(e) => {
                if (!e.currentTarget.open) setVersion(undefined);
              }}
            >
              <summary>Saved versions</summary>
              <HistoryVersion
                version={version ?? profile.version}
                current={profile.version.revision}
                disabled={work.inFlight}
                change={browse}
              />
            </details>
          )}
          {!recent && (
            <p className="notice">
              To edit this profile, <a href="/sign-in">sign out and sign back in</a>. Changes require a
              sign-in within the last 15 minutes.
            </p>
          )}
          <ProfileEditor
            key={profile.version?.operationId ?? 'first'}
            profile={profile}
            pending={work.inFlight}
            canSave={recent && !work.blocked}
            save={save}
          />
        </>
      )}
    </>
  );
}
export function BusinessProfile() {
  return <VerifiedOwner>{(scope) => <Settings key={scope.binding} scope={scope} />}</VerifiedOwner>;
}
