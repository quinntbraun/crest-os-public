'use client';
import { useState, useRef } from 'react';
import { quoteMoney } from '../../commercial/quote-pricing';
import { ownerJson, saveOwnerRecord, type OwnerSession } from '../../client/owner-records';
import {
  travelPage,
  travelSnapshot,
  type TravelSnapshot,
  type TravelChoice,
} from '../../operations/quote-travel-contract';
import { useOwnerScope } from '../workspace-protection';
import { OwnerFeedback, useOwnerWork } from '../owner-action';
import { EstimatedMiles, TravelForm, travelLabel, type RouteQuote } from './travel-form';

const when = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
function TripRecord({ saved, quote }: { saved: TravelSnapshot; quote: RouteQuote }) {
  const { choice, recordedAt, revision, description } = saved;
  const { oneWayMinutes, oneWayHundredths, roundTripMinutes, roundTripHundredths } = choice;
  return (
    <section className="handoff-current">
      <strong>
        {travelLabel[choice.treatment]} · {quoteMoney(choice.cents)}
      </strong>
      <p>
        Decision {revision} · <time dateTime={recordedAt}>{when.format(new Date(recordedAt))}</time>
      </p>
      {(quote.content_hash !== choice.contentHash || quote.content_version !== choice.contentVersion) && (
        <p className="handoff-warning">
          This estimate belongs to an earlier draft. It does not apply to the current offer.
        </p>
      )}
      <p>{description ? description + ' · Before discounts' : 'No additional charge'}</p>
      <p>{choice.reason}</p>
      {choice.origin ? (
        <>
          <p>
            {choice.origin} → {saved.destination}
          </p>
          <p>
            {choice.source} · Depart {choice.departure}
          </p>
          <dl className="trip-metrics">
            <div>
              <dt>One way</dt>
              <dd>
                {oneWayMinutes === null ? 'Unknown time' : oneWayMinutes + ' min'} ·{' '}
                <EstimatedMiles hundredths={oneWayHundredths} />
              </dd>
            </div>
            <div>
              <dt>Round trip</dt>
              <dd>
                {roundTripMinutes === null ? 'Unknown time' : roundTripMinutes + ' min'} ·{' '}
                <EstimatedMiles hundredths={roundTripHundredths} />
              </dd>
            </div>
          </dl>
          {choice.longDriveChecked && <p>Longer drive reviewed</p>}
        </>
      ) : (
        <p>No route estimate for {saved.destination}</p>
      )}
    </section>
  );
}
type Props = { quote: RouteQuote; locked: boolean };
export function QuoteTravel({ quote, locked }: Props) {
  const scope = useOwnerScope();
  if (!scope || scope.businessId !== quote.business_id || quote.customer_safe_snapshot.schemaVersion === 3)
    return null;
  return (
    <TravelPanel
      key={scope.binding + quote.id + ':' + quote.version}
      scope={scope}
      quote={quote}
      locked={locked}
    />
  );
}
function TravelPanel({
  quote,
  scope,
  locked,
}: Props & { scope: NonNullable<ReturnType<typeof useOwnerScope>> }) {
  const [current, setCurrent] = useState<TravelSnapshot | null>();
  const [earlier, setEarlier] = useState<TravelSnapshot | null>(null);
  const [editing, setEditing] = useState(false);
  const top = useRef<HTMLElement>(null);
  const work = useOwnerWork(scope);
  async function load(session: OwnerSession, revision: number | null = null) {
    const query = { revisionId: quote.id, revision };
    const raw = await ownerJson(session, 'travel', query);
    const value = travelPage(raw, scope.businessId, query);
    const result = value.decision === null ? null : travelSnapshot(value.decision, scope.businessId);
    session.signal.throwIfAborted();
    if (result && result.choice.familyId !== quote.family_id) throw Error('OWNER_RECORD_INVALID');
    if (revision === null) {
      setCurrent(result);
      setEarlier(null);
      setEditing(false);
    } else setEarlier(result);
  }
  function read(revision: number | null) {
    void work.run('Checking travel…', (session) => load(session, revision));
  }
  function submit(body: TravelChoice) {
    if (locked || work.blocked) return;
    void work.run('Saving travel decision…', async (session) => {
      await saveOwnerRecord(session, { topic: 'travel', body });
      setEditing(false);
      try {
        await load(session);
      } catch {
        setCurrent(undefined);
        return 'Decision saved. Refresh to see the latest version.';
      }
      top.current?.focus();
      return 'Travel decision saved. The quote total is unchanged.';
    });
  }
  const showing = earlier ?? current;
  const same =
    current?.choice.contentHash === quote.content_hash &&
    current.choice.contentVersion === quote.content_version;
  const editable = quote.state === 'Draft' && !locked;
  return (
    <details
      className="handoff quote-travel"
      onToggle={(event) => {
        if (event.currentTarget.open && current === undefined && !work.inFlight) read(null);
      }}
    >
      <summary ref={top}>Travel and pricing</summary>
      <div className="handoff-content">
        <p>Private to Crest. These details stay out of the customer preview.</p>
        <OwnerFeedback work={work} reload={load} />
        {current === null && <p>No travel decision saved for this revision.</p>}
        {showing && <TripRecord quote={quote} saved={showing} />}
        {!editing && (
          <div className="handoff-row">
            {current !== undefined && !earlier && editable && (
              <button type="button" disabled={work.blocked} onClick={() => setEditing(true)}>
                {same ? 'Revise decision' : 'Record travel'}
              </button>
            )}
            {showing && showing.revision > 1 && (
              <button
                type="button"
                className="secondary"
                disabled={work.inFlight}
                onClick={() => read(showing.revision - 1)}
              >
                Earlier decision
              </button>
            )}
            {earlier && (
              <button
                type="button"
                className="secondary"
                disabled={work.inFlight}
                onClick={() =>
                  read(earlier.revision + 1 >= (current?.revision ?? 0) ? null : earlier.revision + 1)
                }
              >
                Later decision
              </button>
            )}
            <button type="button" className="secondary" disabled={work.inFlight} onClick={() => read(null)}>
              Refresh travel
            </button>
          </div>
        )}
        {locked && quote.state === 'Draft' && (
          <p>Save the quote and check its current status before recording travel.</p>
        )}
        {editing && (
          <>
            <p>Unsaved travel details</p>
            <TravelForm
              quote={quote}
              revision={current?.revision ?? 0}
              previous={same ? current?.choice : undefined}
              disabled={work.blocked || !editable}
              save={submit}
            />
            <button
              type="button"
              className="secondary"
              disabled={work.inFlight}
              onClick={() => setEditing(false)}
            >
              Discard travel edit
            </button>
          </>
        )}
      </div>
    </details>
  );
}
