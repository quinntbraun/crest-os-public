import { useState } from 'react';
import { bookDay, bookKinds } from '../../../../bookkeeping/reviewed-book-input';
import { guides, type BookSession, type Entry } from './entry';
import { Document, Field } from './controls';
import { Detail } from './detail';
import { Review, type Preview } from './review';
import s from './books.module.css';

export function Editor({
  entry,
  session,
  preview,
  prepare,
  edit,
  save,
  cancel,
}: {
  entry: Entry;
  session: BookSession;
  preview: Preview | null;
  prepare: (data: FormData) => void;
  edit: () => void;
  save: () => void;
  cancel: () => void;
}) {
  const [date, setDate] = useState(entry.initialOn ?? session.today);
  const [discard, setDiscard] = useState(false);
  const valid = bookDay(date) && date <= session.today;
  return (
    <section className={s.stack}>
      <div className={s.between}>
        <h2>{preview ? 'Review before posting' : bookKinds[entry.kind]}</h2>
        {!discard && (
          <button type="button" className="secondary" onClick={() => setDiscard(true)}>
            Cancel
          </button>
        )}
      </div>
      {discard && (
        <div className={s.row}>
          <strong>Discard this unsaved entry?</strong>
          <button type="button" className="secondary" onClick={() => setDiscard(false)}>
            Keep working
          </button>
          <button type="button" onClick={cancel}>
            Discard entry
          </button>
        </div>
      )}
      <div hidden={preview !== null || discard}>
        <form
          className={s.sheet}
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            prepare(new FormData(e.currentTarget));
          }}
        >
          {guides[entry.kind] && <p>{guides[entry.kind]}</p>}
          <label>
            Effective date
            <input
              type="date"
              name="effectiveOn"
              value={date}
              onChange={(e) => setDate(e.currentTarget.value)}
              min="1900-01-01"
              max={session.today}
              required
            />
            <small>Set the actual date first. Changing it resets the transaction details below.</small>
          </label>
          {valid ? (
            <Detail scope={{ session, date }} entry={entry} key={date} />
          ) : (
            <p>Choose a date through {session.today}.</p>
          )}
          <h3>Supporting records</h3>
          <p>
            A file stays on this device. Crest records its reference and fingerprint. Keep the originals with
            your accounting records.
          </p>
          <div className={s.grid}>
            <Field
              name="itemReference"
              label="Unique schedule item"
              hint="Identify this line within the document."
            />
            <Field name="policyVersion" label="Approved policy or schedule version" limit={120} />
          </div>
          <label>
            Reason for this entry
            <textarea name="reason" rows={3} required maxLength={1000} />
          </label>
          <Document name="schedule" title="Supporting schedule" />
          <Document name="approval" title="Approval evidence" />
          <div className={s.row}>
            <button type="submit" disabled={!valid}>
              Review journal entry
            </button>
            <button type="button" className="secondary" onClick={() => setDiscard(true)}>
              Cancel entry
            </button>
          </div>
        </form>
      </div>
      {!discard && preview && <Review preview={preview} edit={edit} save={save} />}
    </section>
  );
}
