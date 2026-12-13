'use client';
import { useId, useState } from 'react';
import { quoteDollarsInput, quoteMoney } from '../../commercial/quote-pricing';
import type {
  StoredQuoteRevision,
  StoredQuoteAmendmentRevision,
} from '../../commercial/quote-storage-contract';
import {
  travelChoice,
  treatments,
  type TravelChoice,
  type Treatment,
} from '../../operations/quote-travel-contract';
export type RouteQuote = StoredQuoteRevision | StoredQuoteAmendmentRevision;
export const travelLabel = {
  included: 'Included',
  waived: 'Waived',
  explicit: 'Separate travel line',
  embedded: 'Built into a service line',
} satisfies Record<Treatment, string>;

function decimal(units: string | number | null | undefined) {
  if (units == null) return '';
  const n = BigInt(units);
  return String(n / 100n) + '.' + String(n % 100n).padStart(2, '0');
}
export function EstimatedMiles({ hundredths }: { hundredths: number | null }) {
  return hundredths === null ? <>Unknown miles</> : <>{decimal(hundredths)} mi</>;
}
function readMiles(text: string) {
  if (!text) return null;
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw Error();
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (amount > 2147483647) throw Error();
  return amount;
}
export function TravelForm({
  quote,
  revision,
  previous,
  disabled,
  save,
}: {
  quote: RouteQuote;
  revision: number;
  previous?: TravelChoice | undefined;
  disabled: boolean;
  save: (value: TravelChoice) => void;
}) {
  const [oneWay, setOneWay] = useState(String(previous?.oneWayMinutes ?? '')),
    [roundTrip, setRoundTrip] = useState(String(previous?.roundTripMinutes ?? ''));
  const [distance, setDistance] = useState(decimal(previous?.oneWayHundredths)),
    [total, setTotal] = useState(decimal(previous?.roundTripHundredths));
  const [choice, setChoice] = useState<Treatment | ''>(previous?.treatment ?? '');
  const [line, setLine] = useState(previous?.lineKey ?? '');
  const [issue, setIssue] = useState('');
  const status = useId();
  const longDrive = Number(oneWay) > 35;
  const estimating = !!(oneWay || roundTrip || distance || total);
  const charged = choice === 'explicit' || choice === 'embedded';
  const lines = quote.internal_snapshot.sources.flatMap((source, i) => {
    const row = quote.customer_safe_snapshot.lines[i];
    if (!row || row.grossCents === '0' || (choice === 'explicit' && !source.jobWide)) return [];
    return [{ id: source.stableLineKey, index: i + 1, description: row.description, cents: row.grossCents }];
  });
  function submit(form: HTMLFormElement) {
    if (disabled || !choice) return;
    const inputs = new FormData(form);
    const text = (field: string) => String(inputs.get(field) ?? '').trim();
    const selected = lines.find((r) => r.id === line);
    let oneWayHundredths: number | null, roundTripHundredths: number | null;
    try {
      oneWayHundredths = readMiles(distance);
      roundTripHundredths = readMiles(total);
    } catch {
      return setIssue('Enter miles as a number with up to two decimal places.');
    }
    if (
      (oneWay && roundTrip && Number(oneWay) > Number(roundTrip)) ||
      (oneWayHundredths !== null && roundTripHundredths !== null && oneWayHundredths > roundTripHundredths)
    )
      return setIssue('Check the round trip. It must include the outbound journey.');
    if (charged && !selected) return setIssue('Choose the line that contains the adjustment.');
    let cents = '0';
    if (charged && selected) {
      try {
        cents = choice === 'explicit' ? selected.cents : quoteDollarsInput(text('amount'));
        if (cents === '0' || BigInt(cents) > BigInt(selected.cents)) throw Error();
      } catch {
        return setIssue(
          'Enter a positive amount up to ' + quoteMoney(selected.cents) + ' with up to two decimal places.',
        );
      }
    }
    try {
      const input = travelChoice({
        familyId: quote.family_id,
        revisionId: quote.id,
        contentVersion: quote.content_version,
        contentHash: quote.content_hash,
        revision,
        origin: estimating ? text('origin') : null,
        source: estimating ? text('source') : null,
        departure: estimating ? text('departure') : null,
        oneWayMinutes: oneWay ? Number(oneWay) : null,
        roundTripMinutes: roundTrip ? Number(roundTrip) : null,
        oneWayHundredths,
        roundTripHundredths,
        longDriveChecked: longDrive && inputs.has('checked'),
        treatment: choice,
        lineKey: charged ? line : null,
        cents,
        reason: text('reason'),
      });
      save(input);
    } catch {
      setIssue(
        'Check the route details, review and reason. Use whole minutes or leave a field blank if unknown.',
      );
    }
  }
  return (
    <form
      className="trip-choice"
      aria-label="Record travel treatment"
      onSubmit={(event) => {
        event.preventDefault();
        submit(event.currentTarget);
      }}
      onChange={() => setIssue('')}
    >
      <fieldset disabled={disabled}>
        <legend>Route estimate</legend>
        <p>To {quote.customer_safe_snapshot.workLocation}</p>
        <p className="field-help">
          One trip covers all vehicles. Leave estimates blank if unknown. Only saved quote lines affect the
          price.
        </p>
        <div className="trip-values">
          <label>
            One-way minutes
            <input
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={8}
              value={oneWay}
              onChange={(event) => setOneWay(event.target.value)}
            />
          </label>
          <label>
            Round-trip minutes
            <input
              inputMode="numeric"
              pattern="[0-9]+"
              maxLength={8}
              value={roundTrip}
              onChange={(event) => setRoundTrip(event.target.value)}
            />
          </label>
          <label>
            One-way miles
            <input
              inputMode="decimal"
              maxLength={11}
              value={distance}
              onChange={(event) => setDistance(event.target.value)}
            />
          </label>
          <label>
            Round-trip miles
            <input
              inputMode="decimal"
              maxLength={11}
              value={total}
              onChange={(event) => setTotal(event.target.value)}
            />
          </label>
        </div>
        {estimating && (
          <>
            <label>
              Starting location
              <input name="origin" required maxLength={2000} defaultValue={previous?.origin ?? ''} />
            </label>
            <label>
              Estimate source
              <input
                name="source"
                maxLength={500}
                required
                defaultValue={previous?.source ?? ''}
                placeholder="Manual estimate or route planner"
              />
            </label>
            <label>
              Assumed departure
              <input
                name="departure"
                required
                maxLength={500}
                defaultValue={previous?.departure ?? ''}
                placeholder="Day and approximate time"
              />
            </label>
          </>
        )}
        <label>
          Travel treatment
          <select
            required
            value={choice}
            onChange={(event) => {
              setChoice(event.target.value as typeof choice);
              setLine('');
            }}
          >
            <option value="">Choose treatment</option>
            {treatments.map((key) => (
              <option key={key} value={key}>
                {travelLabel[key]}
              </option>
            ))}
          </select>
        </label>
        {charged &&
          (lines.length ? (
            <>
              <label>
                Saved line
                <select required value={line} onChange={(event) => setLine(event.target.value)}>
                  <option value="">Choose an existing line</option>
                  {lines.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.index}. {row.description} · {quoteMoney(row.cents)}
                    </option>
                  ))}
                </select>
              </label>
              {choice === 'embedded' && (
                <label>
                  Travel already included (USD)
                  <input
                    name="amount"
                    inputMode="decimal"
                    maxLength={20}
                    required
                    defaultValue={previous?.treatment === 'embedded' ? decimal(previous.cents) : ''}
                  />
                </label>
              )}
              <p className="field-help">
                {choice === 'explicit'
                  ? 'The entire job-wide line counts as travel before discounts.'
                  : 'Record only the travel portion of this line before discounts.'}{' '}
                The quote total stays the same.
              </p>
            </>
          ) : (
            <p role="status">
              Add a {choice === 'explicit' ? 'job-wide travel' : 'service'} line with a positive amount and
              save the quote first.
            </p>
          ))}
        <label>
          Reason for this choice
          <input name="reason" maxLength={1000} required />
        </label>
        {longDrive && (
          <label
            className="handoff-check handoff-warning"
            key={[oneWay, roundTrip, distance, total, choice, line].join(':')}
          >
            <input type="checkbox" name="checked" required />
            <span>The outbound drive is over 35 minutes. I reviewed this trip and its price.</span>
          </label>
        )}
        <p role="alert" id={status}>
          {issue}
        </p>
        <button type="submit" disabled={!choice || (charged && !line)} aria-describedby={status}>
          Save travel decision
        </button>
      </fieldset>
    </form>
  );
}
